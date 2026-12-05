"use client";

import { useMemo, useState } from "react";

const countries = [
  { code: "CI", name: "Côte d’Ivoire", currency: "XOF" },
  { code: "CM", name: "Cameroun", currency: "XAF" },
  { code: "TG", name: "Togo", currency: "XOF" },
  { code: "SN", name: "Sénégal", currency: "XOF" },
  { code: "GA", name: "Gabon", currency: "XAF" },
  { code: "CG", name: "Congo", currency: "XAF" },
  { code: "CF", name: "Centrafrique", currency: "XAF" },
  { code: "NG", name: "Nigeria", currency: "NGN" },
];

const money = (value: number, currency: string) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(value) + " " + currency;

export default function TransferForm() {
  const [origin, setOrigin] = useState("CI");
  const [destination, setDestination] = useState("CM");
  const [amount, setAmount] = useState("10000");
  const [phone, setPhone] = useState("");
  const [network, setNetwork] = useState("");

  const from = countries.find((c) => c.code === origin)!;
  const to = countries.find((c) => c.code === destination)!;
  const numericAmount = Number(amount);
  const validAmount = Number.isFinite(numericAmount) && numericAmount >= 2800;
  const fees = validAmount ? Math.round(numericAmount * 0.06) : 0;
  const commission = validAmount ? Math.round(numericAmount * 0.01) : 0;
  const serviceFees = validAmount ? fees - commission : 0;
  const net = validAmount ? numericAmount - fees : 0;
  const sameCurrency = from.currency === to.currency;
  const recipientEstimate = useMemo(() => sameCurrency ? net : null, [sameCurrency, net]);

  return (
    <main style={{ minHeight: "100vh", background: "#071426", color: "#f8fafc", padding: "28px 16px", fontFamily: "Arial, sans-serif" }}>
      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, marginBottom: 28 }}>
          <div>
            <div style={{ color: "#e5bd67", fontWeight: 800, letterSpacing: 3, fontSize: 13 }}>AFRIPAY</div>
            <div style={{ color: "#aab7c9", fontSize: 12, marginTop: 5 }}>Les transferts africains, simplement</div>
          </div>
          <span style={{ border: "1px solid #334155", color: "#cbd5e1", borderRadius: 999, padding: "8px 12px", fontSize: 12 }}>Version préparatoire</span>
        </header>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 22, alignItems: "start" }}>
          <section style={{ background: "#10233d", border: "1px solid #263c58", borderRadius: 22, padding: 22 }}>
            <h1 style={{ fontSize: 27, margin: "0 0 8px" }}>Envoyer de l’argent</h1>
            <p style={{ color: "#aebdd0", margin: "0 0 22px", lineHeight: 1.5 }}>Préparez votre transfert et consultez les frais avant confirmation.</p>

            <label style={label}>Pays d’envoi</label>
            <select value={origin} onChange={(e) => setOrigin(e.target.value)} style={field}>
              {countries.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.currency})</option>)}
            </select>

            <label style={label}>Pays de réception</label>
            <select value={destination} onChange={(e) => setDestination(e.target.value)} style={field}>
              {countries.filter((c) => c.code !== origin).map((c) => <option key={c.code} value={c.code}>{c.name} ({c.currency})</option>)}
            </select>

            <label style={label}>Montant à envoyer ({from.currency})</label>
            <input type="number" min="2800" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} style={field} placeholder="Minimum 2 800" />

            <label style={label}>Téléphone du bénéficiaire</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} style={field} placeholder="Numéro avec indicatif pays" inputMode="tel" />

            <label style={label}>Réseau de réception</label>
            <input value={network} onChange={(e) => setNetwork(e.target.value)} style={field} placeholder="À sélectionner après validation du réseau" />

            {!validAmount && <p style={{ color: "#fbbf24", fontSize: 13, marginTop: 10 }}>Le montant minimum est de 2 800 {from.currency}.</p>}
          </section>

          <aside style={{ background: "#10233d", border: "1px solid #263c58", borderRadius: 22, padding: 22 }}>
            <h2 style={{ fontSize: 20, margin: "0 0 18px" }}>Récapitulatif</h2>
            <div style={summaryRow}><span>Montant envoyé</span><strong>{validAmount ? money(numericAmount, from.currency) : "—"}</strong></div>
            <div style={summaryRow}><span>Commission AfriPay (1 %)</span><strong>{validAmount ? money(commission, from.currency) : "—"}</strong></div>
            <div style={summaryRow}><span>Frais de service (5 %)</span><strong>{validAmount ? money(serviceFees, from.currency) : "—"}</strong></div>
            <div style={{ ...summaryRow, borderTop: "1px solid #334b68", paddingTop: 16, marginTop: 8 }}><strong>Frais totaux (6 %)</strong><strong style={{ color: "#e5bd67" }}>{validAmount ? money(fees, from.currency) : "—"}</strong></div>
            <div style={{ ...summaryRow, fontSize: 18, marginTop: 12 }}><strong>Net à convertir</strong><strong>{validAmount ? money(net, from.currency) : "—"}</strong></div>

            <div style={{ background: "#0a1a2e", border: "1px solid #344b67", borderRadius: 14, padding: 15, marginTop: 20 }}>
              <div style={{ color: "#9fb0c5", fontSize: 12 }}>Taux de change approuvé</div>
              <div style={{ fontSize: 17, fontWeight: 700, marginTop: 6 }}>En attente de validation administrateur</div>
              <div style={{ color: "#9fb0c5", fontSize: 12, marginTop: 8 }}>Aucun taux fictif ne sera appliqué.</div>
              {sameCurrency && validAmount && <div style={{ marginTop: 12, color: "#dbeafe", fontSize: 13 }}>Même devise : estimation indicative après frais : {money(recipientEstimate ?? 0, to.currency)}.</div>}
            </div>

            <button disabled style={{ width: "100%", marginTop: 20, padding: 15, border: 0, borderRadius: 12, background: "#526174", color: "#d8e0e9", fontWeight: 800, fontSize: 15, cursor: "not-allowed" }}>Confirmation indisponible</button>
            <p style={{ color: "#9fb0c5", fontSize: 12, lineHeight: 1.5, marginBottom: 0 }}>Les paiements et décaissements resteront désactivés jusqu’à la validation des taux, des réseaux et des contrôles SasPay.</p>
          </aside>
        </div>

        <footer style={{ color: "#71839a", textAlign: "center", fontSize: 12, marginTop: 24 }}>AfriPay · Sécurité et transparence avant tout</footer>
      </div>
    </main>
  );
}

const label: React.CSSProperties = { display: "block", color: "#cbd5e1", fontSize: 13, fontWeight: 700, margin: "16px 0 7px" };
const field: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: "13px 12px", borderRadius: 10, border: "1px solid #3a506c", background: "#0a1a2e", color: "#f8fafc", fontSize: 15, outline: "none" };
const summaryRow: React.CSSProperties = { display: "flex", justifyContent: "space-between", gap: 12, color: "#cbd5e1", fontSize: 14, margin: "13px 0" };
