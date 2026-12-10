import express from 'express';

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'resourcehub-api' });
});

app.listen(port, () => {
  console.log(`ResourceHub API listening on port ${port}`);
});
