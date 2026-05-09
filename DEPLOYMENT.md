# 🚀 Zomato MS - Deployment Guide

## 📋 Overview

Complete food delivery management system with AI-powered restaurant recommendations, real-time tracking, and advanced analytics.

## 🏗️ Architecture

```
┌─────────────────────────────────┐
│        🌐 Nginx (80/443)        │
│  ┌───────────────────────────────┐ │
│  │ 📱 Frontend (3001)         │ │
│  │ 📊 Analytics (5000)          │ │
│  │ 🍽 Restaurant (3000)         │ │
│  │ 🛒 Order (3001)             │ │
│  │ 🚚 Delivery (4000)            │ │
│  └───────────────────────────────┘ │
│  │ 💾 PostgreSQL (5432)          │ │
│  │ 🔴 Redis (6379)              │ │
│  └───────────────────────────────┘ │
└─────────────────────────────────┘
```

## 🐳 Docker Deployment

### Prerequisites
- Docker & Docker Compose
- Node.js 18+
- PostgreSQL 15+
- Redis 7+

### Quick Start
```bash
# Clone repository
git clone <repository-url>
cd zomatoMS-1

# Set up environment
cp .env.example .env
# Edit .env with your production values

# Start all services
docker-compose up -d

# Check health
node healthcheck.js
```

### Environment Variables
Create `.env` file from `.env.example`:
```bash
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=zomato_ms
DB_USER=postgres
DB_PASSWORD=your-secure-password

# Application
JWT_SECRET=your-super-secret-jwt-key
REDIS_HOST=localhost
REDIS_PORT=6379

# External APIs
STRIPE_SECRET_KEY=sk_live_your-stripe-key
GOOGLE_MAPS_API_KEY=your-google-maps-api-key
TWILIO_ACCOUNT_SID=your-twilio-account-sid
FCM_SERVER_KEY=your-fcm-server-key

# AI Services
GROQ_API_KEY=your-groq-api-key
```

## 📊 Services

### Restaurant Management (Port 3000)
- **API**: `http://localhost:3000/api`
- **Health**: `http://localhost:3000/health`
- **Docs**: `http://localhost:3000/api-docs`

### Order Processing (Port 3001)
- **API**: `http://localhost:3001/api`
- **Health**: `http://localhost:3001/health`

### Delivery Management (Port 4000)
- **API**: `http://localhost:4000/api`
- **WebSocket**: `ws://localhost:4001`
- **Health**: `http://localhost:4000/health`

### Analytics Service (Port 5000)
- **API**: `http://localhost:5000/api`
- **Health**: `http://localhost:5000/health`

### Streamlit Dashboard (Port 8501)
- **Dashboard**: `http://localhost:8501`

## 🤖 Streamlit Dashboard

### Features
- **AI Restaurant Recommendations**: Real-time filtering with LLM integration
- **Analytics Dashboard**: Interactive charts and metrics
- **Data Management**: Restaurant, order, and delivery data
- **Real-time Updates**: Live data without page refresh

### Access
```bash
# Start dashboard
streamlit run streamlit_app.py

# Access in browser
open http://localhost:8501
```

## 🔒 Security

- JWT authentication
- Rate limiting
- CORS configuration
- Input validation
- SQL injection prevention
- HTTPS support (production)

## 📈 Monitoring

### Health Checks
```bash
# Check all services
node healthcheck.js

# Individual service health
curl http://localhost:3000/health
curl http://localhost:3001/health
curl http://localhost:4000/health
curl http://localhost:5000/health
```

### Logs
```bash
# View all service logs
docker-compose logs -f

# Specific service logs
docker-compose logs -f restaurant-service
docker-compose logs -f order-service
docker-compose logs -f delivery-service
docker-compose logs -f analytics-service
```

## 🔧 Development

### Local Development
```bash
# Start development environment
docker-compose -f docker-compose.dev.yml up

# Run tests
npm test

# Database migrations
npm run migrate
npm run migrate:rollback
```

### Code Quality
```bash
# Lint code
npm run lint

# Format code
npm run format

# Type checking
npm run type-check
```

## 🚀 Production Deployment

### AWS ECS (Recommended)
```bash
# Build and push
docker build -t zomato-ms .
docker push your-registry/zomato-ms:latest

# Deploy to ECS
aws ecs create-service --cli-input-json config.json
```

### DigitalOcean App Platform
```bash
# Deploy using App Platform
doctl apps create --image registry.digitalocean.com/zomato-ms:latest
```

### Heroku
```bash
# Deploy to Heroku
heroku create zomato-ms
git push heroku main
```

## 📱 API Documentation

### Swagger UI
- Restaurant: `http://localhost:3000/api-docs`
- Orders: `http://localhost:3001/api-docs`
- Delivery: `http://localhost:4000/api-docs`
- Analytics: `http://localhost:5000/api-docs`

### Postman Collection
Import `docs/zomato-ms.postman_collection.json` into Postman

## 🔧 Configuration Management

### Environment-Specific Configs
- `docker-compose.dev.yml` - Development
- `docker-compose.staging.yml` - Staging
- `docker-compose.prod.yml` - Production

### Database Migrations
```bash
# Run migrations
npm run migrate

# Create new migration
npm run migration:create --name add_new_table
```

## 📊 Scaling

### Horizontal Scaling
- Load balancer (Nginx)
- Multiple service instances
- Database read replicas
- Redis clustering

### Vertical Scaling
- Increase container resources
- Database connection pooling
- Caching optimization

## 🔍 Troubleshooting

### Common Issues
1. **Port Conflicts**: Check if ports are in use
2. **Database Connection**: Verify PostgreSQL is running
3. **Redis Connection**: Check Redis connectivity
4. **Environment Variables**: Ensure all required variables are set
5. **Volume Permissions**: Check Docker volume permissions

### Debug Commands
```bash
# Check container status
docker ps

# View container logs
docker logs <container-name>

# Execute commands in container
docker exec -it <container-name> /bin/bash

# Restart services
docker-compose restart <service-name>
```

## 📞 Support

### Documentation
- [API Documentation](./docs/api/)
- [Database Schema](./docs/database/)
- [Deployment Guide](./docs/deployment/)
- [Troubleshooting](./docs/troubleshooting/)

### Contact
- Technical Support: dev-team@zomato-ms.com
- Issues: [GitHub Issues](https://github.com/your-org/zomato-ms/issues)

---

**🎉 Ready to deploy your complete food delivery management system!**
