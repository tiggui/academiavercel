import { useState } from "react";
import "./App.css";

function App() {
  const [count, setCount] = useState(0);

  return (
    <div className="app">
      <h1>Academia Vercel</h1>
      <p>Modelo básico de React funcionando.</p>

      <button onClick={() => setCount((c) => c + 1)}>
        Contador: {count}
      </button>
    </div>
  );
}

export default App;
