const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = require('./config/database');
const Client = require('./models/Client');
const Ticket = require('./models/Ticket');
const Invoice = require('./models/Invoice');
const Deposit = require('./models/Deposit');
const User = require('./models/User');

const collections = {
  clients: Client,
  tickets: Ticket,
  invoices: Invoice,
  deposits: Deposit,
  users: User
};

const args = process.argv.slice(2);
const resetOnly = args.includes('--reset');
const fileFlagIndex = args.indexOf('--file');
const dataFile = fileFlagIndex !== -1 ? args[fileFlagIndex + 1] : null;

function resolveDataFile(filePath) {
  if (!filePath) {
    return null;
  }
  return path.isAbsolute(filePath) ? filePath : path.join(__dirname, filePath);
}

function readSeedPayload(filePath) {
  const absolutePath = resolveDataFile(filePath);
  if (!absolutePath || !fs.existsSync(absolutePath)) {
    throw new Error(`Impossible de trouver le fichier de donnees: ${filePath || ''}`);
  }

  const raw = fs.readFileSync(absolutePath, 'utf8');
  const parsed = JSON.parse(raw);
  if (typeof parsed !== 'object' || !parsed) {
    throw new Error('Le fichier doit contenir un objet JSON avec les tableaux attendus.');
  }
  return parsed;
}

async function clearCollections() {
  for (const [name, Model] of Object.entries(collections)) {
    await Model.deleteMany({});
    console.log(`✔ Donnees ${name} supprimees`);
  }
}

async function insertCollections(payload) {
  const summary = {};

  for (const [name, Model] of Object.entries(collections)) {
    const docs = payload[name];
    if (!Array.isArray(docs) || docs.length === 0) {
      continue;
    }
    const inserted = await Model.insertMany(docs);
    summary[name] = inserted.length;
    console.log(`✔ ${inserted.length} ${name} importes`);
  }

  return summary;
}

async function seedDatabase() {
  try {
    await connectDB();
    console.log('Connexion MongoDB OK');

    if (resetOnly) {
      console.log('Option --reset detectee. Suppression des collections...');
      await clearCollections();
      console.log('Base nettoyee. Aucun jeu de donnees n\'a ete importe.');
      return;
    }

    if (!dataFile) {
      console.log('Aucun fichier specifie. Utilisez --file <chemin-du-json> pour importer vos propres donnees.');
      console.log('Exemple: node seeder.js --file data/seed-data.json');
      return;
    }

    const payload = readSeedPayload(dataFile);
    await clearCollections();
    const summary = await insertCollections(payload);

    console.log('\nImport termine. Resume :');
    Object.entries(summary).forEach(([name, count]) => {
      console.log(`- ${name}: ${count}`);
    });
  } catch (error) {
    console.error('Erreur lors du seeding :', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

if (require.main === module) {
  seedDatabase();
}

module.exports = seedDatabase;

