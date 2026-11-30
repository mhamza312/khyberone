# KhyberOne – Citizen Complaint Portal

**A Microservices-Based Digital Citizen Complaint Management System**

KhyberOne is a web-based citizen complaint management platform designed to simplify the process of submitting, tracking, and managing public complaints through a centralized digital system.

The platform uses a microservices architecture to provide modularity, scalability, maintainability, and independent service management.

---

## Project Overview

KhyberOne provides a digital communication channel between citizens and administrative authorities.

Citizens can submit complaints, upload supporting documents, and monitor complaint progress. Administrators and authorized officers can manage complaints, review submissions, and coordinate their resolution.

### Key Objectives

- Digitize the citizen complaint submission process.
- Improve complaint tracking and management.
- Provide centralized administrative control.
- Reduce manual paperwork and processing delays.
- Build a scalable and maintainable cloud-ready application.
- Implement containerization and service-based deployment.

---

## Key Features

### Citizen Portal
- Citizen registration and authentication.
- Secure login system.
- Submit new complaints.
- Upload supporting documents.
- Track complaint status.
- View complaint history.
- Receive complaint-related notifications.

### Administration Portal
- Administrative authentication.
- Manage citizen accounts.
- Review submitted complaints.
- Approve, reject, and process complaints.
- Assign and manage complaint workflows.
- Monitor complaint activities.

### System Features
- Microservices-based architecture.
- RESTful API communication.
- Centralized API Gateway.
- PostgreSQL database integration.
- Docker containerization.
- Service-level health checks.
- Environment-based configuration.
- Automated service orchestration using Docker Compose.

---

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, JavaScript, CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Architecture | Microservices |
| API | REST APIs |
| Containerization | Docker |
| Orchestration | Docker Compose |
| Web Server | Nginx |
| Version Control | Git, GitHub |
| Operating System | Ubuntu Linux |

---

## System Architecture

KhyberOne follows a microservices architecture in which different application responsibilities are handled by independent services.

### Core Services

| Service | Responsibility |
|---|---|
| Frontend | Citizen and administrative user interface |
| API Gateway | Centralized API routing |
| Auth Service | Authentication and authorization |
| User Service | User account management |
| Citizen Service | Citizen-related operations |
| Complaint Service | Complaint submission and management |
| Admin Service | Administrative operations |
| Document Service | Document and file management |
| Notification Service | Complaint-related notifications |
| PostgreSQL | Persistent database storage |

Each service is containerized and managed through Docker Compose.

---

## Project Structure

```text
KhyberOne-Citizen-portal/
│
├── frontend/
│
├── gateway/
│
├── auth-service/
│
├── user-service/
│
├── citizen-service/
│
├── complaint-service/
│
├── admin-service/
│
├── document-service/
│
├── notification-service/
│
├── postgres/
│
├── scripts/
│
├── docs/
│
├── docker-compose.yml
│
├── .env.example
│
├── .gitignore
│
└── README.md
```

*Note: The directory structure above represents the main project components. Actual files may vary.*

---

## Installation and Setup

### Prerequisites

Install the following tools before running the project:

- Ubuntu Linux
- Git
- Docker Engine
- Docker Compose

Verify installations:

```bash
docker --version
docker compose version
git --version
```

### 1. Clone the Repository

```bash
git clone https://github.com/mhamza312/KhyberOne-Citizen-portal.git
```

Navigate into the project:

```bash
cd KhyberOne-Citizen-portal
```

### 2. Configure Environment Variables

Run the environment setup script if provided:

```bash
chmod +x scripts/setup-env.sh
./scripts/setup-env.sh
```

Configure the required environment variables in your `.env` file.

**Important:** Never upload your actual `.env` file, database passwords, API keys, or other sensitive credentials to GitHub.

### 3. Build and Start Services

Run:

```bash
docker compose up -d --build
```

This builds the application images and starts the configured containers.

### 4. Check Running Containers

```bash
docker compose ps
```

### 5. View Application Logs

```bash
docker compose logs -f
```

To check a specific service:

```bash
docker compose logs -f auth-service
```

### 6. Stop the Application

```bash
docker compose down
```

---

## Application Access

Once the containers are running successfully, access the application through the configured frontend address.

For example:

```text
http://localhost:PORT
```

Replace `PORT` with the frontend port configured in your Docker Compose file.

---

## Docker Management Commands

Start services:

```bash
docker compose up -d
```

Rebuild services:

```bash
docker compose up -d --build
```

Check containers:

```bash
docker ps
```

View logs:

```bash
docker compose logs -f
```

Restart services:

```bash
docker compose restart
```

Stop and remove containers:

```bash
docker compose down
```

---

## Security Considerations

- Environment variables are used for sensitive configuration.
- Authentication and authorization are handled through dedicated services.
- Database credentials should remain private.
- Services communicate through configured internal networking.
- Production deployments should use HTTPS.
- Access to administrative functionality should be restricted to authorized users.

---

## Future Enhancements

- Kubernetes-based container orchestration.
- CI/CD pipeline integration.
- Cloud infrastructure deployment.
- Automated monitoring and logging.
- Advanced role-based access control.
- Improved application security.
- Automated backup and recovery.
- Performance optimization and scalability improvements.

---

## Project Goals

This project demonstrates the practical implementation of:

- Microservices architecture.
- Backend API development.
- Database integration.
- Docker containerization.
- Linux-based application deployment.
- Cloud-native infrastructure concepts.
- Service orchestration and management.

---

## Developer

**Muhammad Hamza**

Software Engineering Student  
Abdul Wali Khan University Mardan

**GitHub:** https://github.com/mhamza312

---

## License

This project is developed for academic and educational purposes.
