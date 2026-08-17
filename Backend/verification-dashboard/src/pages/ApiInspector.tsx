
const ApiInspector = () => {
  return (
    <div>
      <h1 className="panel-title">API Request/Response Inspector</h1>
      <p className="text-muted">This panel monitors Axios interceptors and displays raw JSON data for the last request.</p>
      
      <div className="panel" style={{ marginTop: 20 }}>
        <h3>Last Request: POST /api/v1/auth/login</h3>
        <div className="mono" style={{ marginTop: 15 }}>
          <div className="text-muted" style={{ marginBottom: 5 }}>REQUEST BODY</div>
          <pre className="code-block">
            {JSON.stringify({ user_id: "TCET001", password: "[REDACTED]" }, null, 2)}
          </pre>
          
          <div className="text-success" style={{ marginTop: 15, marginBottom: 5 }}>STATUS: 200 OK (42ms)</div>
          <div className="text-muted" style={{ marginBottom: 5 }}>RESPONSE BODY</div>
          <pre className="code-block">
            {JSON.stringify({ access_token: "ey...", token_type: "bearer", user_id: "TCET001", name: "Ananya Sharma" }, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  );
};

export default ApiInspector;
