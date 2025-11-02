const { NodeSDK } = require('@opentelemetry/sdk-node');
const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-grpc');
const { OTLPMetricExporter } = require('@opentelemetry/exporter-metrics-otlp-grpc');
const { PeriodicExportingMetricReader } = require('@opentelemetry/sdk-metrics');
const { OTLPLogExporter } = require('@opentelemetry/exporter-logs-otlp-grpc');
const { BatchLogRecordProcessor } = require('@opentelemetry/sdk-logs');
const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
const { credentials } = require('@grpc/grpc-js');
const Pyroscope = require('@pyroscope/nodejs');

console.log('Initializing OpenTelemetry SDK...');

const traceExporter = new OTLPTraceExporter({
  url: 'otel-collector:4317',
  credentials: credentials.createInsecure(),
});

const metricExporter = new OTLPMetricExporter({
  url: 'otel-collector:4317',
  credentials: credentials.createInsecure(),
});

const logExporter = new OTLPLogExporter({
  url: 'otel-collector:4317',
  credentials: credentials.createInsecure(),
});

const sdk = new NodeSDK({
  traceExporter,
  metricReader: new PeriodicExportingMetricReader({
    exporter: metricExporter,
    exportIntervalMillis: 5000,
  }),
  logRecordProcessor: new BatchLogRecordProcessor(logExporter),
  instrumentations: [getNodeAutoInstrumentations({
    '@opentelemetry/instrumentation-fs': {
      enabled: false,
    },
  })],
});

sdk.start()

console.log('Initializing Pyroscope...');
Pyroscope.init({
  serverAddress: 'http://pyroscope:4040',
  appName: 'nodejsapp',
});
console.log('Pyroscope initialized');