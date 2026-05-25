# Mini Hosting Control Panel (DevOps Interview Task)

A working end-to-end demo for deployment orchestration using React, Express, MongoDB, Redis/BullMQ, and a separate worker process that deploys Docker containers to EC2 via AWS SSM and invokes Lambda.

## Architecture

Frontend (React + Tailwind) -> Express API -> MongoDB -> BullMQ (Redis) -> Worker -> AWS SSM -> EC2 Docker -> Lambda

## Features Implemented

- Deployment form with client name, Docker image, and domain
- `POST /api/deploy` creates deployment records and enqueues jobs
- Sequential dynamic port allocation starting from `3001`
- Worker updates deployment states: `Pending`, `Deploying`, `Completed`, `Failed`
- Worker executes SSM deployment commands and invokes Lambda
- Frontend polls `GET /api/status/:id` every 3 seconds for live updates
- Deployment dashboard with status badges and deployment URL

## Project Structure

```txt
project-root/
├── frontend/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── models/
│   │   ├── queues/
│   │   ├── workers/
│   │   ├── services/
│   │   └── app.js
│   ├── worker.js
│   └── package.json
└── README.md
```

## Prerequisites

- Node.js 18+
- MongoDB running locally or remote URI
- Redis running on upstash on port 6379
- AWS resources (for real deployment mode):
  - EC2 with Docker + SSM agent + IAM role `AmazonSSMManagedInstanceCore`
  - Lambda function
  - IAM user credentials with SSM SendCommand + Lambda InvokeFunction permissions

## Setup

### 1. Backend

```bash
cd backend
npm install
copy .env.example .env
```

Edit `.env` with your values.

If you want to demo without AWS, set:

```env
MOCK_AWS=true
EC2_PUBLIC_IP=localhost
```

### 2. Frontend

```bash
cd ../frontend
npm install
copy .env.example .env
```

## Run

Open 3 terminals:

### Terminal 1 (API)

```bash
cd backend
npm run dev
```

### Terminal 2 (Worker)

```bash
cd backend
npm run worker
```

### Terminal 3 (Frontend)

```bash
cd frontend
npm run dev
```

Open the shown Vite URL (usually `http://localhost:5173`).

## API

### Create deployment

`POST /api/deploy`

```json
{
  "clientName": "Client A",
  "domain": "clienta.local",
  "image": "nginx:latest"
}
```

Response:

```json
{
  "success": true,
  "deploymentId": "..."
}
```

### Get deployment status

`GET /api/status/:id`

Response shape:

```json
{
  "success": true,
  "deployment": {
    "_id": "...",
    "clientName": "Client A",
    "domain": "clienta.local",
    "image": "nginx:latest",
    "status": "Completed",
    "containerPort": 3001,
    "deploymentUrl": "http://EC2_PUBLIC_IP:3001",
    "logs": [],
    "errorMessage": "",
    "createdAt": "...",
    "updatedAt": "..."
  }
}
```

## Interview Demo Flow

1. Submit deployment request in UI.
2. Show record in MongoDB with `Pending` state.
3. Show Redis queue processing through worker logs.
4. Show status transitions in UI (`Pending -> Deploying -> Completed`).
5. Open deployment URL from dashboard.
6. Explain SSM and Lambda integration points from worker code.

## Notes

- The API server only validates, stores, and enqueues jobs.
- All deployment logic is isolated in worker process.
- Polling strategy is implemented as requested (3-second interval).
- For real DNS you would later add ALB/nginx reverse proxy + Route53, but this demo intentionally uses `EC2_PUBLIC_IP:PORT`.
