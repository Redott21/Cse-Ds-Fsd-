const express = require('express');
const app = express();

app.use(express.json());

// GET API
app.get('/student', (req, res) => {
    res.send('Student details');
});

// POST API
app.post('/student', (req, res) => {
    res.json(req.body);
});

// PUT API
app.put('/student/:id', (req, res) => {
    res.send('Student updated');
});

// DELETE API
app.delete('/student/:id', (req, res) => {
    res.send('Student deleted');
});

app.listen(3000, () => {
    console.log('Server running on port 3000');
});