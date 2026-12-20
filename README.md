# DeployTrack – Smart Cloud Operations Management System

DeployTrack is a MERN Stack web application that helps manage software projects, deployments, and incidents through a centralized dashboard.

It provides a simple interface for tracking project progress, monitoring deployments, managing incidents, and viewing operational analytics.

## Features

### Authentication and Security
- User Registration and Login
- JWT-based authentication using secure HttpOnly cookies
- Password hashing using bcrypt
- Server-side token invalidation on logout
- MongoDB-backed login rate limiting
- Request Origin validation
- Protected API routes
- Input validation for registration and login

### Project Management
- Create, view, update, and delete projects
- Track project status
- Search and filter projects

### Deployment Management
- Create and manage deployments
- Track deployment versions and environments
- Monitor deployment status
- View deployment history

### Incident Management
- Create and manage incidents
- Track incident priority and status
- Search and filter incidents

### Dashboard and Analytics
- Centralized dashboard
- Project and deployment overview
- Incident tracking
- Analytics and operational insights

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

**Security and Authentication**
- JSON Web Token (JWT)
- bcrypt
- HttpOnly Cookies
- MongoDB-based Login Rate Limiting
- CORS and Origin Protection

**Development Tools**
- Git and GitHub
- Visual Studio Code
- Postman

**Development Workflow**
- Used GitHub Copilot CLI and Code0 for AI-assisted development.
- Used Code0 to plan authentication security improvements and review code changes.
- Used Git and GitHub for version control and collaboration.

## Project Structure

```text
DeployTrack/
│
├── client/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── ...
│   └── package.json
│
├── server/
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── server.js
│   └── package.json
│
├── README.md
└── .gitignore
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/shrutikaghadge40/DeployTrack.git
cd DeployTrack
```

### 2. Backend Setup

```bash
cd server
npm install
```

Create a `.env` file inside the `server` folder and configure the required environment variables.

Example configuration:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_strong_secret_key
CLIENT_ORIGIN=http://localhost:5173
TRUST_PROXY_HOPS=0
```

For production, configure cookie security settings according to your HTTPS and deployment setup.

Start the backend:

```bash
npm run dev
```

### 3. Frontend Setup

Open another terminal:

```bash
cd client
npm install
npm run dev
```

If the backend API is hosted at a different address, configure `VITE_API_URL` in the frontend environment.

## Local Development URLs

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:5000 |

## Security Highlights

- Passwords are stored as bcrypt hashes.
- Authentication tokens are stored in HttpOnly cookies.
- Logout invalidates existing tokens using token versioning.
- Login attempts are rate-limited using MongoDB.
- CORS is restricted to the configured frontend origin.
- State-changing requests are checked against the configured Origin.
- Protected routes require valid authentication.

## Future Enhancements

- Role-based access control
- Email notifications
- Real-time deployment monitoring
- Cloud deployment integration
- Advanced analytics and reporting

## Author

Developed as a MERN Stack project.

**GitHub:** https://github.com/shrutikaghagde40/DeployTrack

## Application Screenshots

### Login Page
![Login Page](screenshots/login.png)

### Register Page
![Register Page](screenshots/register.png)

### Dashboard
![Dashboard](screenshots/dashboard.png)

### Projects Management
![Projects](screenshots/projects.png)

### Deployments Management
![Deployments](screenshots/deployments.png)

### Incidents Management
![Incidents](screenshots/incidents.png)

### Analytics Dashboard
![Analytics](screenshots/analytics.png)