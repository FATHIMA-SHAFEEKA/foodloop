import { useEffect, useState } from "react";
import { getHealth } from "./services/health.service";

function App() {
  const [status, setStatus] = useState<
    "loading" | "connected" | "error"
  >("loading");

  const [message, setMessage] = useState(
    "Checking backend connection..."
  );

  useEffect(() => {
    const controller = new AbortController();

    async function checkConnection() {
      try {
        const result = await getHealth(controller.signal);

        if (result.success && result.data.status === "ok") {
          setStatus("connected");
          setMessage(`${result.data.service} is running.`);
        } else {
          setStatus("error");
          setMessage("Unexpected API response.");
        }
      } catch {
        if (controller.signal.aborted) return;

        setStatus("error");
        setMessage("Unable to connect to the backend.");
      }
    }

    void checkConnection();

    return () => controller.abort();
  }, []);

  return (
    <main
      style={{
        maxWidth: "640px",
        margin: "80px auto",
        padding: "24px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <h1>FoodLoop</h1>

      <p>Surplus Food Redistribution Platform</p>

      <hr />

      <h2>Development Environment</h2>

      <p>Frontend: Running</p>

      <p>
        Backend:{" "}
        <strong
          style={{
            color:
              status === "connected"
                ? "green"
                : status === "error"
                  ? "red"
                  : "gray",
          }}
        >
          {status}
        </strong>
      </p>

      <p role="status">{message}</p>
    </main>
  );
}

export default App;
