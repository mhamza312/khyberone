# KhyberOne – Citizen Complaint Portal

### A Microservices-Based Digital Citizen Complaint Management Platform

KhyberOne is a digital citizen complaint management platform designed to simplify communication between citizens and administrative authorities. It provides a centralized system for submitting, tracking, reviewing, and managing public complaints.

The project follows a **microservices architecture** and uses Docker-based containerization to support modular development, deployment, and scalability.

---

## Overview

Traditional complaint management processes can involve paperwork, delays, and limited transparency. KhyberOne aims to improve this process by providing a centralized digital platform where citizens can submit complaints and authorized administrators can manage them efficiently.

### Main Objectives

- Digitize citizen complaint management.
- Simplify complaint submission and tracking.
- Improve communication between citizens and authorities.
- Provide administrative complaint management.
- Implement a modular microservices architecture.
- Apply modern containerization and deployment practices.

---

## Features

### Citizen Portal
- Citizen registration and login.
- Submit complaints online.
- Upload supporting documents.
- Track complaint status.
- View submitted complaints.
- Receive complaint-related notifications.

### Administration Portal
- Secure administrative login.
- Review submitted complaints.
- Manage complaint records.
- Process pending complaints.
- Manage citizen accounts.
- Monitor complaint activities.

### Infrastructure Features
- Microservices-based backend.
- Centralized API Gateway.
- RESTful API communication.
- PostgreSQL database.
- Docker containerization.
- Docker Compose orchestration.
- Nginx-based web serving.
- Environment-based configuration.

---

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js |
| Backend | Node.js |
| Framework | Express.js |
| Database | PostgreSQL |
| API Communication | REST APIs |
| Architecture | Microservices |
| Containerization | Docker |
| Orchestration | Docker Compose |
| Web Server | Nginx |
| Version Control | Git & GitHub |
| Development Environment | Ubuntu Linux |

---

## Microservices Architecture

KhyberOne separates its application functionality into independent services.

| Service | Description |
|---|---|
| Frontend | User interface for citizens and administrators |
| Gateway | API routing and request management |
| Auth Service | Authentication and authorization |
| User Service | User account management |
| Citizen Service | Citizen-related operations |
| Complaint Service | Complaint submission and processing |
| Admin Service | Administrative management |
| Document Service | Document and file handling |
| Notification Service | Notification management |
| PostgreSQL | Database storage |

---

## Project Structure

```text
KhyberOne/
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

---

## Getting Started

### Prerequisites

Make sure the following tools are installed:

- Ubuntu Linux
- Git
- Docker Engine
- Docker Compose

Verify the installations:

```bash
git --version
docker --version
docker compose version
```

### 1. Clone the Repository

```bash
git clone https://github.com/mhamza312/KhyberOne.git
```

### 2. Navigate to the Project

```bash
cd KhyberOne
```

### 3. Configure Environment Variables

If the environment setup script is available, execute:

```bash
chmod +x scripts/setup-env.sh
./scripts/setup-env.sh
```

Configure the required environment variables in the generated `.env` file.

**Security Notice:** Never upload your actual `.env` file, database passwords, API keys, or other sensitive credentials to GitHub.

### 4. Build and Start the Application

```bash
docker compose up -d --build
```

### 5. Check Running Services

```bash
docker compose ps
```

### 6. View Application Logs

```bash
docker compose logs -f
```

To inspect a particular service:

```bash
docker compose logs -f auth-service
```

### 7. Stop the Application

```bash
docker compose down
```

---

## Application Access

After successfully starting the containers, open the frontend using the configured local port.

```text
http://localhost:PORT
```

Replace `PORT` with the frontend port defined in `docker-compose.yml`.

---

## Docker Commands Reference

| Command | Purpose |
|---|---|
| `docker compose up -d` | Start application services |
| `docker compose up -d --build` | Build and start services |
| `docker compose ps` | Check service status |
| `docker compose logs -f` | View application logs |
| `docker compose restart` | Restart services |
| `docker compose down` | Stop and remove containers |
| `docker images` | List Docker images |
| `docker ps` | List running containers |

---

## Future Improvements

- Kubernetes deployment.
- CI/CD pipeline automation.
- Cloud infrastructure integration.
- Monitoring and centralized logging.
- Enhanced security and access control.
- Automated database backups.
- Improved scalability and performance.

---

## Learning Outcomes

This project demonstrates practical implementation of:

- Software architecture and microservices.
- Backend development and REST API integration.
- Relational database management.
- Docker and containerization.
- Linux server administration.
- Application deployment and orchestration.
- Cloud-native infrastructure concepts.

---

## Developer

**Muhammad Hamza**

Software Engineering Student  
Abdul Wali Khan University Mardan

GitHub: [@mhamza312](https://github.com/mhamza312)

**Repository:** [KhyberOne](https://github.com/mhamza312/KhyberOne)

---

## License

Developed for academic and educational purposes.
