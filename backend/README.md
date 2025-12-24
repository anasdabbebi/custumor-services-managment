# Customer Service Management - Backend API

Backend API for the Customer Service Management system built with Express.js and MongoDB.

## Prerequisites

- Node.js (v14 or higher)
- MongoDB (local installation or MongoDB Atlas connection string)

## Installation

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file in the backend directory:
```env
MONGODB_URI=mongodb://localhost:27017/customer-service-management
PORT=3000
NODE_ENV=development
```

## Database Setup

### Seed the Database

Run the seeder to populate the database with sample data:

```bash
npm run seed
```

This will create:
- 5 sample clients
- 4 sample users (ADMIN, RSC, RESP, TECH)
- 5 sample tickets
- 2 sample invoices
- 5 sample deposits

### Sample Credentials

| Role  | Username | Password |
|-------|----------|----------|
| ADMIN | admin    | admin123 |
| RSC   | rsc      | rsc123   |
| RESP  | resp     | resp123  |
| TECH  | tech     | tech123  |

## Running the Server

Start the development server:

```bash
npm start
```

The server will run on `http://localhost:3000` (or the port specified in your `.env` file).

## API Endpoints

### Health Check
- `GET /api/health` - Check server status

### Clients
- `GET /api/clients` - Get all clients
- `GET /api/clients/:id` - Get a single client by ID
- `POST /api/clients` - Create a new client
- `PUT /api/clients/:id` - Update a client
- `DELETE /api/clients/:id` - Delete a client

### Tickets
- `GET /api/tickets` - Get all tickets (supports query params: `?status=Pending&clientId=...`)
- `GET /api/tickets/:id` - Get a single ticket by ID
- `POST /api/tickets` - Create a new ticket
- `PUT /api/tickets/:id` - Update a ticket
- `DELETE /api/tickets/:id` - Delete a ticket

### Invoices
- `GET /api/invoices` - Get all invoices (supports query params: `?paymentStatus=Paid&ticketId=...`)
- `GET /api/invoices/:id` - Get a single invoice by ID
- `POST /api/invoices` - Create a new invoice
- `PUT /api/invoices/:id` - Update an invoice
- `PATCH /api/invoices/:id/pay` - Mark invoice as paid
- `DELETE /api/invoices/:id` - Delete an invoice

### Deposits
- `GET /api/deposits` - Get all deposits (supports query params: `?status=Pending&ticketId=...`)
- `GET /api/deposits/:id` - Get a single deposit by ID
- `POST /api/deposits` - Create a new deposit
- `PUT /api/deposits/:id` - Update a deposit
- `DELETE /api/deposits/:id` - Delete a deposit

### Users & Auth
- `GET /api/users` - Get all users
- `GET /api/users/:id` - Get a single user by ID
- `POST /api/users` - Create a new user (permissions auto-derived from role if omitted)
- `PUT /api/users/:id` - Update a user
- `DELETE /api/users/:id` - Delete a user
- `POST /api/users/login` - Authenticate via username/email + password and receive role + permissions

## Testing Endpoints

### Using the Test Script

If you have Node.js 18+ (which includes native fetch):

```bash
node test-endpoints.js
```

### Using cURL

```bash
# Get all clients
curl http://localhost:3000/api/clients

# Get a specific client
curl http://localhost:3000/api/clients/CLI-001

# Get all tickets
curl http://localhost:3000/api/tickets

# Get tickets by status
curl http://localhost:3000/api/tickets?status=Pending

# Get all invoices
curl http://localhost:3000/api/invoices

# Get all deposits
curl http://localhost:3000/api/deposits

# Get all users
curl http://localhost:3000/api/users
```

### Using Postman or Similar Tools

1. Import the endpoints listed above
2. Set the base URL to `http://localhost:3000/api`
3. Test each endpoint

## Project Structure

```
backend/
├── config/
│   └── database.js          # MongoDB connection configuration
├── models/
│   ├── Client.js            # Client schema
│   ├── Ticket.js            # Ticket schema
│   ├── Invoice.js           # Invoice schema
│   ├── Deposit.js           # Deposit schema
│   └── User.js              # User schema
├── routes/
│   ├── clients.js           # Client CRUD routes
│   ├── tickets.js           # Ticket CRUD routes
│   ├── invoices.js          # Invoice CRUD routes
│   ├── deposits.js          # Deposit CRUD routes
│   └── users.js             # User CRUD routes
├── index.js                 # Main server file
├── seeder.js                # Database seeder script
├── test-endpoints.js        # Endpoint testing script
└── package.json             # Dependencies and scripts
```

## Notes

- All models support both custom string IDs (e.g., "CLI-001") and MongoDB ObjectIds
- The seeder automatically generates custom IDs for all entities
- Tickets automatically track status history when status is updated
- Invoices automatically calculate totals from items and tax

