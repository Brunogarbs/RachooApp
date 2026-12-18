import { formatarReais } from "../utils/format";
import Avatar from "./Avatar";
import Folha from "./Folha";

const centavos = v => Math.round(v * 100);

function Conta({ pessoa, nome }) {
  const linhas = [
    ["Pagou em gastos", pessoa.pagou],
    ["Consumiu (sua parte nos gastos)", -pessoa.devia],
    pessoa.enviou ? ["Já mandou em pagamentos", pessoa.enviou] : null,
    pessoa.recebeu ? ["Já recebeu em pagamentos", -pessoa.recebeu] : null
  ].filter(Boolean);
  return (
    <div className="explica-conta">
      <div className="explica-conta-cabeca">
        <Avatar nome={pessoa.nome} tamanho="pequeno" />
        <strong>{nome}</strong>
      </div>
      {linhas.map(([rotulo, valor]) => (
        <div key={rotulo} className="explica-linha">
          <span className="suave">{rotulo}</span>
          <span className={`valor ${valor < 0 ? "deve" : ""}`}>
            {valor < 0 ? "− " : "+ "}{formatarReais(Math.abs(valor))}
          </span>
        </div>
      ))}
      <div className="explica-linha explica-total">
        <span>{pessoa.saldo < 0 ? "Falta pagar" : pessoa.saldo > 0 ? "Tem a receber" : "Zerado"}</span>
        <span className={`valor ${pessoa.saldo < 0 ? "deve" : "recebe"}`}>{formatarReais(Math.abs(pessoa.saldo))}</span>
      </div>
    </div>
  );
}

// "Por que fulano paga ciclano?": a conta de cada um, os gastos que ligam os
// dois e a regra de juntar as dívidas para ter menos PIX.
export default function ExplicacaoFolha({ transferencia: t, pessoas, gastos, nome, onClose }) {
  const de = pessoas.find(p => p.id === t.de.id);
  const para = pessoas.find(p => p.id === t.para.id);
  const nomeDe = nome(t.de);
  const nomePara = nome(t.para);
  const objeto = nomePara === "Você" ? "você" : nomePara;

  // Gastos que quem recebe pagou e de que quem paga participou
  const emComum = gastos
    .filter(g => g.pagoPor.id === t.para.id)
    .map(g => ({ gasto: g, parte: g.divisoes.find(d => d.pessoa.id === t.de.id)?.valor || 0 }))
    .filter(x => x.parte > 0);
  const totalComum = emComum.reduce((s, x) => s + centavos(x.parte), 0);
  const direto = totalComum >= centavos(t.valor);

  return (
    <Folha titulo={`Por que ${nomeDe} paga ${objeto}?`} onClose={onClose}>
      <p className="explica-intro">
        {nomeDe} deve <strong>{formatarReais(t.valor)}</strong> para {objeto}.
        {" "}
        {direto
          ? `${nomeDe} participou de gastos que ${objeto} pagou e ainda não acertou essa parte.`
          : `${nomeDe} ficou devendo no total, e ${objeto} tem a receber. O Rachoo App liga quem deve a quem tem a receber para todo mundo fazer o menor número de PIX.`}
      </p>

      {emComum.length > 0 && (
        <div className="explica-bloco">
          <span className="rotulo-grupo">Gastos que {objeto} pagou com {nomeDe === "Você" ? "você" : nomeDe} junto</span>
          {emComum.map(({ gasto, parte }) => (
            <div key={gasto.id} className="explica-linha">
              <span>{gasto.descricao}</span>
              <span className="valor">{formatarReais(parte)}</span>
            </div>
          ))}
          {!direto && (
            <p className="suave pequeno" style={{ marginTop: 6 }}>
              O resto do valor vem de outros gastos: veja a conta de cada um abaixo.
            </p>
          )}
        </div>
      )}

      {de && para && (
        <div className="explica-bloco">
          <span className="rotulo-grupo">A conta de cada um</span>
          <Conta pessoa={de} nome={nomeDe} />
          <Conta pessoa={para} nome={nomePara} />
        </div>
      )}

      <p className="suave pequeno explica-regra">
        Como funciona: cada um soma o que pagou e tira o que consumiu. Quem ficou negativo paga quem ficou
        positivo, sempre pelo menor número de transferências. Quando todos os PIX forem feitos, todo mundo zera.
      </p>
    </Folha>
  );
}
