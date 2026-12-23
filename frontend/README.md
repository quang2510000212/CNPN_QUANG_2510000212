# Frontend — Hệ thống Quản lý Thư viện

Khung giao diện React + Vite + Ant Design.

## Chạy phát triển

```bash
npm install
npm run dev
```

Mặc định chạy ở `http://localhost:5173` và proxy `/api` tới `http://localhost:8081`. Có thể đổi địa chỉ backend qua biến môi trường `VITE_API_PROXY_TARGET`.

## Kiểm tra

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run build
docker build -t library-frontend:khung .
```
