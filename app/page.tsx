export default function Home() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#071426", color: "white" }}>
      <section style={{ maxWidth: 560, textAlign: "center" }}>
        <p style={{ color: "#d9b45b", letterSpacing: 3, fontWeight: 700 }}>AFRIPAY</p>
        <h1>Les transferts africains, simplement.</h1>
        <p style={{ color: "#cbd5e1", lineHeight: 1.6 }}>L’espace technique AfriPay est initialisé. Le parcours de transfert sera activé après la configuration sécurisée des paiements, des taux de change et des décaissements.</p>
        <p style={{ color: "#fbbf24", fontSize: 14 }}>Mode préparation — aucun transfert réel n’est encore autorisé.</p>
      </section>
    </main>
  );
}
