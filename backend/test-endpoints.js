/**
 * Simple script to test API endpoints after seeding
 * Run: node test-endpoints.js
 */

const baseURL = process.env.API_URL || 'http://localhost:3000/api';

async function testEndpoint(method, endpoint, data = null) {
  try {
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    };
    
    if (data) {
      options.body = JSON.stringify(data);
    }
    
    const response = await fetch(`${baseURL}${endpoint}`, options);
    const result = await response.json();
    
    console.log(`\n${method} ${endpoint}`);
    console.log(`Status: ${response.status}`);
    if (response.ok) {
      if (Array.isArray(result)) {
        console.log(`✓ Retrieved ${result.length} items`);
        if (result.length > 0) {
          console.log(`  First item ID: ${result[0].id || result[0]._id}`);
        }
      } else {
        console.log(`✓ Success`);
        console.log(`  ID: ${result.id || result._id}`);
      }
    } else {
      console.log(`✗ Error: ${result.message || JSON.stringify(result)}`);
    }
    return { success: response.ok, data: result };
  } catch (error) {
    console.log(`\n${method} ${endpoint}`);
    console.log(`✗ Error: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function runTests() {
  console.log('=== Testing API Endpoints ===\n');
  console.log(`Base URL: ${baseURL}\n`);
  
  // Test Health Check
  await testEndpoint('GET', '/health');
  
  // Test Clients
  console.log('\n--- Testing Clients ---');
  await testEndpoint('GET', '/clients');
  const clientsResult = await testEndpoint('GET', '/clients');
  if (clientsResult.success && clientsResult.data.length > 0) {
    const firstClientId = clientsResult.data[0].id || clientsResult.data[0]._id;
    await testEndpoint('GET', `/clients/${firstClientId}`);
  }
  
  // Test Tickets
  console.log('\n--- Testing Tickets ---');
  await testEndpoint('GET', '/tickets');
  const ticketsResult = await testEndpoint('GET', '/tickets');
  if (ticketsResult.success && ticketsResult.data.length > 0) {
    const firstTicketId = ticketsResult.data[0].id || ticketsResult.data[0]._id;
    await testEndpoint('GET', `/tickets/${firstTicketId}`);
  }
  
  // Test Invoices
  console.log('\n--- Testing Invoices ---');
  await testEndpoint('GET', '/invoices');
  const invoicesResult = await testEndpoint('GET', '/invoices');
  if (invoicesResult.success && invoicesResult.data.length > 0) {
    const firstInvoiceId = invoicesResult.data[0].id || invoicesResult.data[0]._id;
    await testEndpoint('GET', `/invoices/${firstInvoiceId}`);
  }
  
  // Test Deposits
  console.log('\n--- Testing Deposits ---');
  await testEndpoint('GET', '/deposits');
  const depositsResult = await testEndpoint('GET', '/deposits');
  if (depositsResult.success && depositsResult.data.length > 0) {
    const firstDepositId = depositsResult.data[0].id || depositsResult.data[0]._id;
    await testEndpoint('GET', `/deposits/${firstDepositId}`);
  }
  
  // Test Users
  console.log('\n--- Testing Users ---');
  await testEndpoint('GET', '/users');
  
  console.log('\n=== Testing Complete ===');
}

// Check if fetch is available (Node 18+)
if (typeof fetch === 'undefined') {
  console.error('Error: This script requires Node.js 18+ or you need to install node-fetch');
  console.error('Alternatively, use curl or Postman to test the endpoints manually.');
  process.exit(1);
}

runTests().catch(console.error);

