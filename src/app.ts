import express, { Request, Response } from 'express';
import cors from 'cors';
import { PrismaClient } from '../generated/prisma'; // your custom output path

const app = express();
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

// Create a new entry
app.post('/data', async (req: Request, res: Response) => {
  try {
    const { name, email } = req.body;
    const newData = await prisma.data.create({
      data: { name, email },
    });
    res.status(201).json(newData);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Read all entries
app.get('/data', async (_req: Request, res: Response) => {
  const allData = await prisma.data.findMany();
  res.json(allData);
});

// Read one by ID
app.get('/data/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const data = await prisma.data.findUnique({
    where: { id: Number(id) },
  });
  if (data) res.json(data);
  else res.status(404).json({ error: 'Data not found' });
});

// Update by ID
app.put('/data/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, email } = req.body;
  try {
    const updated = await prisma.data.update({
      where: { id: Number(id) },
      data: { name, email },
    });
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Delete by ID
app.delete('/data/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await prisma.data.delete({
      where: { id: Number(id) },
    });
    res.json({ message: 'Deleted successfully' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Start server
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
