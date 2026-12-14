const byId = id => document.getElementById(id);
byId("form").addEventListener("submit", event => {
  event.preventDefault();
  const status = text => { byId("status").textContent = text; };
  const payload = {action: "sendMessage", document: byId("doc").value};
  if (byId("kind").value) payload.type = byId("kind").value;
  const data = JSON.stringify(payload);
  if (new TextEncoder().encode(data).length > 32000) {
    status("Use the REST API for documents larger than 32 KB.");
    return;
  }
  let socket;
  try {
    const endpoint = new URL(byId("endpoint").value);
    if (endpoint.protocol !== "wss:") throw new Error();
    socket = new WebSocket(endpoint);
  } catch {
    status("Enter the wss:// endpoint from the stack outputs.");
    return;
  }
  byId("submit").disabled = true;
  byId("result").textContent = "";
  status("Connecting…");
  let finished = false;
  const finish = message => {
    finished = true;
    status(message);
    socket.close();
  };
  socket.onopen = () => { status("Analyzing…"); socket.send(data); };
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.chunk) byId("result").append(document.createTextNode(message.chunk));
    else if (message.status === "complete") finish("Complete · " + message.model_used);
    else if (message.error || message.message) finish(message.error || message.message);
  };
  socket.onerror = () => finish("Connection failed. Check the endpoint and try again.");
  socket.onclose = () => {
    byId("submit").disabled = false;
    if (!finished) status("Disconnected before analysis completed. Please retry.");
  };
});
