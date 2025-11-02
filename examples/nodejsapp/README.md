
# Node.js Observability Example

This example demonstrates how to instrument a Node.js application with OpenTelemetry for traces, metrics, and logs, and with Pyroscope for profiling.

## Prerequisites

* Docker

## Getting Started

1. **Clone the repository:**

   ```bash
   git clone https://github.com/signalflux/examples.git
   cd examples/nodejsapp
   ```

2. **Start the observability stack, the application and the load generator:**

   ```bash
   docker-compose up -d
   ```

3. **View the data in Grafana:**

   Open your browser and navigate to `http://localhost:3001`.

   You should see the following data sources pre-configured:

   * **Loki:** For logs
   * **Mimir:** For metrics
   * **Tempo:** For traces
   * **Pyroscope:** For profiles

   You can use the "Explore" view in Grafana to query the data from these data sources.
