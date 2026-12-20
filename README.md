
# DeployTrack – Smart Cloud Operations Management System

DeployTrack is a MERN Stack web application designed to manage projects, deployments, and incidents through a centralized dashboard.

## Features

- User Registration and Login
- JWT Authentication
- Project Management (Create, Read, Update, Delete)
- Deployment Management
- Incident Management
- Search and Filter
- Deployment History Tracking
- Analytics Dashboard
- Responsive User Interface

## Technology Stack

**Frontend**
- React.js
- Vite
- CSS

**Backend**
- Node.js
- Express.js

**Database**
- MongoDB
- Mongoose

**Authentication**
- JSON Web Token (JWT)
- bcrypt

## Installation and Setup

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Backend Setup

```bash
cd server
npm install
npm run dev
```

Configure your MongoDB connection and JWT secret in the server `.env` file. Set
`CLIENT_ORIGIN` to the exact frontend origin when it is not
`http://localhost:5173`. In production, serve the frontend and backend over
HTTPS so the authentication cookie is secure.

### 3. Frontend Setup

Open another terminal:

```bash
cd client
npm install
npm run dev
```

Set `VITE_API_URL` in the frontend environment to the backend API base URL when
it is not `http://localhost:5000/api`.

## Local Development URLs

- Frontend: http://localhost:5173
- Backend: http://localhost:5000

## Project Structure

- client – React frontend
- server – Express backend and APIs

## Author

Developed as a MERN Stack project.
