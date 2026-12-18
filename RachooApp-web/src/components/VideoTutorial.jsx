// Vídeo passo a passo (≈50 s, sem som): criar evento, chamar a galera,
// lançar gastos, ver quem paga quem e pagar com PIX.
export default function VideoTutorial({ autoPlay = false }) {
  return (
    <video
      className="video-tutorial"
      src="/tutorial.mp4"
      poster="/tutorial-capa.jpg"
      controls
      playsInline
      muted
      autoPlay={autoPlay}
      preload={autoPlay ? "auto" : "none"}
      aria-label="Vídeo: como usar o Rachoo App em 5 passos"
    />
  );
}
