const prom = require('prom-client');
const { getMetrics } = require('../config/circuitBreaker');
const registry = new prom.Registry();
prom.collectDefaultMetrics({ register: registry });
const latency = new prom.Histogram({
  name:'inkspace_http_seconds', help:'Gateway request time',
  labelNames:['method','route','status'], registers:[registry],
});
new prom.Gauge({
  name:'inkspace_circuit_open', help:'Open downstream circuits', labelNames:['service'],
  registers:[registry],
  collect() {
    for (const [url, metric] of Object.entries(getMetrics())) {
      this.set({service:new URL(url).hostname}, Number(metric.state === 'OPEN'));
    }
  }
});

module.exports = app => {
  app.get('/metrics', async (req,res,next) => {
    try { res.type(registry.contentType).end(await registry.metrics()); }
    catch(err) { next(err); }
  });
  app.use((req,res,next) => {
    const end = latency.startTimer();
    res.once('finish',()=>end({method:req.method, route:req.route?.path || 'unmatched',status:String(res.statusCode)}));
    next();
  });
};
