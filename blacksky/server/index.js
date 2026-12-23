import express from 'express';
import mongoose, { Schema } from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const { JWT_SECRET, MONGO_URI } = process.env;
if (!JWT_SECRET || !MONGO_URI) throw new Error('Set MONGO_URI and JWT_SECRET in server/.env');

const org = { type: Schema.Types.ObjectId, required: true, index: true };
const model = (name, fields) => mongoose.model(name, new Schema(fields, { timestamps: true }));
const User = model('User', { org, orgName: String, email: { type: String, unique: true, required: true }, password: String });
const Supplier = model('Supplier', { org, name: { type: String, required: true }, reliability: { type: Number, min: 0, max: 100 }, certExpiry: Date });
const Component = model('Component', { org, name: { type: String, required: true }, project: String,
  supplier: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true }, alternate: String,
  stock: { type: Number, min: 0, default: 0 }, monthlyUse: { type: Number, min: 0, default: 0 }, eol: Date });
const Incident = model('Incident', { org, title: String, status: { type: String, enum: ['Open', 'Resolved'], default: 'Open' },
  priority: String, tasks: [{ title: String, done: { type: Boolean, default: false } }] });

const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(express.static(new URL('../client/dist', import.meta.url).pathname));
const sign = u => ({ token: jwt.sign({ org: u.org }, JWT_SECRET, { expiresIn: '8h' }), orgName: u.orgName });

app.post('/api/register', async (req, res) => {
  const { email, password, orgName } = req.body;
  if (!email || !orgName || String(password).length < 8) return res.status(400).json({ error: 'Enter a company, email and password of 8+ characters.' });
  if (await User.exists({ email: String(email).toLowerCase() })) return res.status(409).json({ error: 'That email is already registered.' });
  const u = await User.create({ org: new mongoose.Types.ObjectId(), orgName, email: String(email).toLowerCase(), password: await bcrypt.hash(String(password), 12) });
  res.json(sign(u));
});
app.post('/api/login', async (req, res) => {
  const u = await User.findOne({ email: String(req.body.email).toLowerCase() });
  if (!u || !await bcrypt.compare(String(req.body.password), u.password)) return res.status(401).json({ error: 'Email or password is incorrect.' });
  res.json(sign(u));
});

app.use('/api', (req, res, next) => {
  try { req.org = jwt.verify(req.headers.authorization?.split(' ')[1], JWT_SECRET).org; next(); }
  catch { res.status(401).json({ error: 'Session expired. Sign in again.' }); }
});

app.get('/api/data', async (req, res) => {
  const q = { org: req.org };
  const [suppliers, components, incidents] = await Promise.all([Supplier.find(q), Component.find(q), Incident.find(q).sort('-createdAt')]);
  res.json({ suppliers, components, incidents });
});

app.post('/api/suppliers', async (req, res) => res.json(await Supplier.create({ ...req.body, _id: undefined, org: req.org })));
app.post('/api/components', async (req, res) => {
  if (!await Supplier.exists({ _id: req.body.supplier, org: req.org })) return res.status(400).json({ error: 'Choose one of your suppliers.' });
  res.json(await Component.create({ ...req.body, _id: undefined, org: req.org }));
});

app.post('/api/demo', async (req, res) => {
  if (await Supplier.exists({ org: req.org })) return res.status(409).json({ error: 'Demo data only loads into an empty workspace.' });
  const [a, b] = await Supplier.create([{ org: req.org, name: 'Helix Microcircuits (fictional)', reliability: 71 }, { org: req.org, name: 'Northforge Alloys (fictional)', reliability: 93 }]);
  const c = (name, project, supplier, stock, monthlyUse, alternate = '') => ({ org: req.org, name, project, supplier, stock, monthlyUse, alternate });
  await Component.create([c('Flight control FPGA', 'Kestrel UAV', a, 24, 40), c('Power regulator', 'Sentinel radar', a, 300, 90, 'VR-220'), c('Signal processor', 'Sentinel radar', a, 15, 20), c('Titanium bracket', 'Kestrel UAV', b, 500, 50)]);
  res.json({ ok: true });
});

// Rules-based estimate: coverage = stock / monthly use * 30 days
function simulate(components, days) {
  const rows = components.map(c => {
    const coverage = c.monthlyUse ? Math.floor(c.stock / c.monthlyUse * 30) : null;
    const gap = coverage === null ? 0 : Math.max(0, days - coverage);
    const risk = gap > 0 && !c.alternate ? 'Critical' : gap > 0 ? 'High' : 'Watch';
    return { id: c.id, name: c.name, project: c.project, alternate: c.alternate, coverage, gap, risk };
  }).sort((x, y) => y.gap - x.gap);
  const actions = ['Ring-fence existing stock for priority orders.'];
  if (rows.some(r => r.gap && r.alternate)) actions.push('Verify the recorded alternate parts are qualified, then order.');
  if (rows.some(r => r.gap && !r.alternate)) actions.push('Start engineering validation for parts with no alternate.');
  if (rows.some(r => r.gap)) actions.push('Reschedule production for projects facing a stock gap.');
  return { rows, actions, projects: [...new Set(rows.map(r => r.project).filter(Boolean))],
    level: rows.some(r => r.risk === 'Critical') ? 'Critical' : rows.some(r => r.gap) ? 'High' : 'Watch' };
}

app.post('/api/simulate', async (req, res) => {
  const days = Math.min(730, Math.max(1, Number(req.body.days) || 60));
  const s = await Supplier.findOne({ _id: req.body.supplier, org: req.org });
  if (!s) return res.status(404).json({ error: 'Supplier not found.' });
  res.json({ supplier: s.name, days, ...simulate(await Component.find({ org: req.org, supplier: s._id }), days) });
});

app.post('/api/incidents', async (req, res) => {
  const { title, priority, actions = [] } = req.body;
  res.json(await Incident.create({ org: req.org, title, priority, tasks: actions.map(t => ({ title: t })) }));
});
app.patch('/api/incidents/:id/tasks/:task', async (req, res) => {
  const i = await Incident.findOne({ _id: req.params.id, org: req.org });
  const t = i?.tasks.id(req.params.task);
  if (!t) return res.status(404).json({ error: 'Task not found.' });
  t.done = !t.done;
  i.status = i.tasks.every(x => x.done) ? 'Resolved' : 'Open';
  res.json(await i.save());
});

app.use((err, req, res, next) => res.status(400).json({ error: err.message }));
await mongoose.connect(MONGO_URI);
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log('BLACKSKY on :' + PORT));
