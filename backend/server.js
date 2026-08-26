import express from 'express';
import cors from 'cors';
import './db.js';
import authRoutes from './routes/auth.js';
import gameRoutes from './routes/games.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ ok: true, time: Date.now() }));
app.use('/api/auth', authRoutes);
app.use('/api/games', gameRoutes);

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

app.listen(PORT, () => {
  console.log(`Stellar Casino backend listening on http://localhost:${PORT}`);
});
