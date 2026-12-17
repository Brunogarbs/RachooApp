import { createContext, useCallback, useContext, useRef, useState } from "react";

const AvisoContext = createContext(() => {});

// Mensagem curta no rodapé, no lugar de alert()
export function AvisoProvider({ children }) {
  const [aviso, setAviso] = useState(null);
  const timer = useRef(null);

  const avisar = useCallback((texto, tipo = "info") => {
    clearTimeout(timer.current);
    setAviso({ texto, tipo, id: Date.now() });
    timer.current = setTimeout(() => setAviso(null), 3500);
  }, []);

  return (
    <AvisoContext.Provider value={avisar}>
      {children}
      <div aria-live="polite">
        {aviso && (
          <div key={aviso.id} className={`aviso ${aviso.tipo === "erro" ? "erro-aviso" : ""}`}>
            {aviso.texto}
          </div>
        )}
      </div>
    </AvisoContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAviso() {
  return useContext(AvisoContext);
}
