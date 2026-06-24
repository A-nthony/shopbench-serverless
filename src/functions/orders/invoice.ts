import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import PDFDocument from 'pdfkit';
import { getDb } from '../../lib/db';
import { requireAuth } from '../../lib/auth-guard';
import { notFound } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import { Order, OrderItem } from '../../lib/models';

async function invoice(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const auth = requireAuth(event);

  const body = JSON.parse(event.body || '{}');
  const orderId = parseInt(body.orderId || '', 10);

  if (!orderId) {
    return notFound('orderId es requerido');
  }

  await getDb();

  const order = await Order.findByPk(orderId, {
    include: [{ model: OrderItem }],
  });

  if (!order) {
    return notFound('Pedido no encontrado');
  }

  if (order.user_id !== auth.userId) {
    return {
      statusCode: 403,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ error: 'No tienes acceso a este pedido' }),
    };
  }

  const doc = new PDFDocument({ margin: 50 });
  const chunks: Buffer[] = [];

  doc.on('data', (chunk) => chunks.push(chunk));
  doc.on('end', () => {});

  doc.fontSize(20).text('SHOPBENCH', { align: 'center' });
  doc.fontSize(14).text('Factura', { align: 'center' });
  doc.moveDown();

  doc.fontSize(10).text(`Pedido #${order.id}`);
  doc.text(`Fecha: ${order.created_at}`);
  doc.text(`Cliente ID: ${order.user_id}`);
  doc.text(`Estado: ${order.status}`);
  doc.moveDown();

  doc.fontSize(12).text('Productos:', { underline: true });
  doc.moveDown(0.5);

  const items = (order as any).Order_Items || (order as any).order_items || [];

  for (const item of items) {
    doc.fontSize(10).text(
      `  x${item.quantity}  Producto #${item.product_id}  @ $${parseFloat(item.unit_price.toString()).toFixed(2)}  = $${(item.quantity * parseFloat(item.unit_price.toString())).toFixed(2)}`
    );
  }

  doc.moveDown();
  doc.fontSize(14).text(`Total: $${parseFloat(order.total.toString()).toFixed(2)}`, { align: 'right' });

  doc.end();

  const pdfBuffer = Buffer.concat(chunks);

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="invoice-${order.id}.pdf"`,
      'Access-Control-Allow-Origin': '*',
    },
    body: pdfBuffer.toString('base64'),
    isBase64Encoded: true,
  };
}

export const handler = withErrorHandler(invoice);
