// Cloudflare Pages Function: mọi yêu cầu /api/* đi vào bộ xử lý chung.
// Cần gắn D1 với tên biến DB (xem wrangler.toml và README.md).
import { handle } from '../../server/api.js';

export const onRequest = ({ request, env }) => handle(request, env);
