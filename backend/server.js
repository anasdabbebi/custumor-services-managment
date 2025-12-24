const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

const clientRoutes = require('./routes/client');

app.use('/api/clients', clientRoutes);

mongoose.connect(
  process.env.MONGO_URI || 
  process.env.MONGODB_URI || 
  'mongodb://localhost:27017/customer-service-management'
)
.then(() => console.log("MongoDB connecté"))
.catch((err) => console.log(err));

app.get('/', (req, res) => {
  res.send('API is running');
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`Serveur lancé sur le port ${PORT}`)
);
