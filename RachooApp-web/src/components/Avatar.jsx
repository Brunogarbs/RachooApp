// Bolinha com a inicial; a cor sai do nome, então cada pessoa mantém a sua
const CORES = 6;

function corDoNome(nome = "") {
  let soma = 0;
  for (const letra of nome) soma = (soma * 31 + letra.charCodeAt(0)) % 997;
  return soma % CORES;
}

export default function Avatar({ nome = "", tamanho = "medio" }) {
  const inicial = nome.trim().charAt(0).toUpperCase() || "?";
  return (
    <span className={`avatar avatar-${tamanho} avatar-cor-${corDoNome(nome)}`} aria-hidden="true">
      {inicial}
    </span>
  );
}
