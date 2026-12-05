"use client";

import { useState } from "react";

type Rate = { id: number; from_currency: string; to_currency: string; rate: string; source: string; status: string; created_at: string };
type Transfer = { id: number; reference: string; sender_country: string; recipient_country: string; amount: string; commission: string; service_fee: string; conversion_fee: string; payix_fee: string; afri_service_fee: string; total_fee: string; recipient_amount: string|null; beneficiary_phone: string; payout_network: string|null; sender_email: string|null; sender_name: string|null; payment_status: string; payout_status: string; notification_status: string; created_at: string };
type Event = { event_id: string; event_type: string | null; processing_status: string; received_at: string };

export default function AdminPage() {
  const [token, setToken] = useState("");
  const [data, setData] = useState<{rates:Rate[];transfers:Transfer[];events:Event[]}|null>(null);
  const [message, setMessage] = useState("");
  const [fromCurrency, setFromCurrency] = useState("XOF");
  const [toCurrency, setToCurrency] = useState("XAF");
  const [rate, setRate] = useState("");
  const [source, setSource] = useState("");

  async function load() {
    setMessage("Chargement…");
    const response = await fetch("/api/admin", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
    const result = await response.json();
    if (!response.ok) { setData(null); setMessage(response.status === 401 ? "Accès refusé : vérifie le jeton administrateur." : "Base de données indisponible."); return; }
    setData(result); setMessage("Données administrateur chargées.");
  }

  async function action(body: Record<string, unknown>) {
    const response = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify(body) });
    const result = await response.json();
    setMessage(result.ok ? "Opération enregistrée." : "Erreur : " + (result.error || "opération refusée"));
    if (result.ok) await load();
  }

  const card: React.CSSProperties = { background: "#10233d", border: "1px solid #263c58", borderRadius: 16, padding: 18 };
  const button: React.CSSProperties = { background: "#e5bd67", color: "#071426", border: 0, borderRadius: 9, padding: "10px 14px", fontWeight: 800, cursor: "pointer" };
  const input: React.CSSProperties = { background: "#071426", border: "1px solid #3a506c", borderRadius: 8, color: "#fff", padding: 10, width: "100%", boxSizing: "border-box" };

  return <main style={{ minHeight: "100vh", background: "#071426", color: "#f8fafc", padding: "28px 16px", fontFamily: "Arial,sans-serif" }}>
    <div style={{ maxWidth: 1100, margin: "0 auto" }}>
      <header style={{ marginBottom: 26 }}><div style={{ color: "#e5bd67", fontWeight: 900, letterSpacing: 3 }}>AFRIPAY / ADMIN</div><h1 style={{ fontSize: 28, margin: "8px 0" }}>Centre de contrôle</h1><p style={{ color: "#aebdd0" }}>Validation des paiements, suivi des transferts et confirmation des versements bénéficiaires.</p></header>
      <section style={{ ...card, marginBottom: 18 }}>
        <h2 style={{ marginTop: 0 }}>Authentification administrateur</h2>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input type="password" autoComplete="current-password" placeholder="Jeton AFRIPAY_ADMIN_TOKEN" value={token} onChange={e=>setToken(e.target.value)} style={{ ...input, flex: "1 1 280px" }} />
          <button onClick={load} style={button}>Ouvrir le tableau</button>
        </div>
        <p style={{ color: "#aebdd0", fontSize: 12, marginBottom: 0 }}>Le jeton doit être défini dans les variables d’environnement Vercel. Il n’est pas enregistré dans le navigateur.</p>
        {message && <p role="status" style={{ color: "#e5bd67", marginBottom: 0 }}>{message}</p>}
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 16 }}>
        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Proposer un taux</h2>
          <label style={{ display:"block",fontSize:13,margin:"10px 0 5px" }}>Devise source</label><select value={fromCurrency} onChange={e=>setFromCurrency(e.target.value)} style={input}>{["XOF","XAF","CDF","GHS","GNF","INR","KES","MWK","MZN","NGN","RWF","SLE","TZS","UGX","USD","ZMW"].map(x=><option key={x}>{x}</option>)}</select>
          <label style={{ display:"block",fontSize:13,margin:"10px 0 5px" }}>Devise cible</label><select value={toCurrency} onChange={e=>setToCurrency(e.target.value)} style={input}>{["XOF","XAF","NGN"].map(x=><option key={x}>{x}</option>)}</select>
          <label style={{ display:"block",fontSize:13,margin:"10px 0 5px" }}>Taux proposé</label><input type="number" min="0" step="any" value={rate} onChange={e=>setRate(e.target.value)} style={input} placeholder="Taux documenté" />
          <label style={{ display:"block",fontSize:13,margin:"10px 0 5px" }}>Source et date de consultation</label><input value={source} onChange={e=>setSource(e.target.value)} style={input} placeholder="Source vérifiable" />
          <button style={{ ...button, marginTop: 12, width:"100%" }} onClick={()=>action({action:"propose_rate",fromCurrency,toCurrency,rate:Number(rate),source})}>Soumettre à validation</button>
        </section>

        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Taux proposés</h2>
          {!data?.rates.length && <p style={{ color:"#aebdd0" }}>Aucun taux chargé.</p>}
          {data?.rates.map(r=><div key={r.id} style={{ borderTop:"1px solid #334b68",padding:"12px 0" }}>
            <strong>{r.from_currency} → {r.to_currency} : {r.rate}</strong><div style={{ color:"#aebdd0",fontSize:12 }}>{r.source} · {r.status}</div>
            {r.status==="proposed" && <div style={{ display:"flex",gap:8,marginTop:8 }}><button style={button} onClick={()=>action({action:"review_rate",id:r.id,status:"approved"})}>Approuver</button><button style={{ ...button,background:"#8f3d49",color:"#fff" }} onClick={()=>action({action:"review_rate",id:r.id,status:"rejected"})}>Rejeter</button></div>}
          </div>)}
        </section>
      </div>

      <section style={{ ...card, marginTop:16 }}>
        <h2 style={{ marginTop:0 }}>Transferts récents</h2>
        {!data?.transfers.length && <p style={{ color:"#aebdd0" }}>Aucun transfert enregistré pour le moment.</p>}
        <div style={{ display:"grid",gap:12 }}>{data?.transfers.map(t=><div key={t.id} style={{borderTop:"1px solid #334b68",paddingTop:12}}><div style={{display:"flex",justifyContent:"space-between",gap:8,flexWrap:"wrap"}}><strong>{t.reference} · {t.sender_country} → {t.recipient_country}</strong><span style={{color:"#e5bd67"}}>{t.amount} · commission {t.commission} · conversion {t.conversion_fee} · Payix {t.payix_fee} · service AfriPay {t.afri_service_fee} · total frais {t.total_fee}</span></div><div style={{fontSize:13,color:"#aebdd0",marginTop:6}}>Bénéficiaire : {t.beneficiary_phone} ({t.payout_network||"réseau non indiqué"}) · Reçoit : {t.recipient_amount||"—"} · E-mail : {t.sender_email||"—"}</div><div style={{fontSize:13,marginTop:6}}>Paiement : <strong>{t.payment_status}</strong> · Versement : <strong>{t.payout_status}</strong> · Notification : {t.notification_status}</div><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:9}}>{t.payment_status==="pending"&&<button style={button} onClick={()=>action({action:"confirm_payment",reference:t.reference})}>Confirmer paiement reçu</button>}{t.payment_status==="paid"&&t.payout_status!=="completed"&&<button style={button} onClick={()=>action({action:"complete_payout",reference:t.reference})}>Confirmer versement effectué</button>}</div></div>)}</div>
      </section>

      <section style={{ ...card, marginTop:16 }}>
        <h2 style={{ marginTop:0 }}>Notifications SasPay</h2>
        {!data?.events.length && <p style={{ color:"#aebdd0" }}>Aucun événement enregistré.</p>}
        {data?.events.map(e=><div key={e.event_id} style={{ padding:"9px 0",borderTop:"1px solid #263c58",fontSize:13 }}><strong>{e.event_type || "Événement"}</strong><div style={{ color:"#aebdd0" }}>{e.event_id} · {e.processing_status}</div></div>)}
      </section>
    </div>
  </main>;
}
