export const NextResponse = Response;
export const pendingReceipts = [];
export const receipts = [];
export function after(callback) { pendingReceipts.push(callback); }
export function sendReceipt(booking) { receipts.push(booking); }
