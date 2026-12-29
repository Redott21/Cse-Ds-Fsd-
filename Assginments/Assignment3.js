const express = require('express');
const app = express();
app.use(express.json());

// In-memory data store
let students = [
  { id: 1, name: 'Alice Johnson' },
  { id: 2, name: 'Bob Smith' },
  { id: 3, name: 'Charlie Brown' }
];
let nextId = 4;

// GET all students
app.get('/api/students', (req, res) => {
  res.json(students);
});

// GET student by id
app.get('/api/students/:id', (req, res) => {
  const student = students.find(s => s.id === parseInt(req.params.id));
  if (!student) return res.status(404).json({ error: 'Student not found' });
  res.json(student);
});

// POST create student
app.post('/api/students', (req, res) => {
  const { name } = req.body;
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'name is required' });
  }
  const student = { id: nextId++, name: name.trim() };
  students.push(student);
  res.status(201).json(student);
});

// PUT update student
app.put('/api/students/:id', (req, res) => {
  const student = students.find(s => s.id === parseInt(req.params.id));
  if (!student) return res.status(404).json({ error: 'Student not found' });

  const { name } = req.body;
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'name is required' });
  }
  student.name = name.trim();
  res.json(student);
});

// DELETE student
app.delete('/api/students/:id', (req, res) => {
  const idx = students.findIndex(s => s.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Student not found' });
  students.splice(idx, 1);
  res.status(204).send();
});

app.listen(3000, () => console.log('Server running at http://localhost:3000'));