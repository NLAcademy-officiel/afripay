"use client";
import { useMemo, useState } from "react";

const countries=[
 {code:"CI",name:"Côte d’Ivoire",currency:"XOF",networks:["Wave","Orange Money","MTN Money","Moov Money"]},
 {code:"CM",name:"Cameroun",currency:"XAF",networks:["MTN MoMo","Orange Money"]},
 {code:"BF",name:"Burkina Faso",currency:"XOF",networks:["Mobile Money","Virement bancaire"]},
 {code:"BJ",name:"Bénin",currency:"XOF",networks:["Mobile Money","Virement bancaire"]},
 {code:"CD",name:"Congo-Kinshasa (RDC)",currency:"CDF",networks:["Mobile Money","Virement bancaire"]},
 {code:"CG",name:"Congo-Brazzaville",currency:"XAF",networks:["MTN MoMo","Airtel Money","Virement bancaire"]},
 {code:"GA",name:"Gabon",currency:"XAF",networks:["Airtel Money","Moov Money","Virement bancaire"]},
 {code:"GH",name:"Ghana",currency:"GHS",networks:["Mobile Money","Virement bancaire"]},
 {code:"GN",name:"Guinée Conakry",currency:"GNF",networks:["Mobile Money","Virement bancaire"]},
 {code:"IN",name:"Inde",currency:"INR",networks:["UPI / Banque","Virement bancaire"]},
 {code:"KE",name:"Kenya",currency:"KES",networks:["M-Pesa","Banque"]},
 {code:"ML",name:"Mali",currency:"XOF",networks:["Orange Money","Moov Money","Virement bancaire"]},
 {code:"MW",name:"Malawi",currency:"MWK",networks:["Mobile Money","Virement bancaire"]},
 {code:"MZ",name:"Mozambique",currency:"MZN",networks:["M-Pesa","e-Mola","mKesh","Banque"]},
 {code:"NE",name:"Niger",currency:"XOF",networks:["Mobile Money","Virement bancaire"]},
 {code:"NG",name:"Nigeria",currency:"NGN",networks:["OPay","PalmPay","Virement bancaire"]},
 {code:"RW",name:"Rwanda",currency:"RWF",networks:["MTN MoMo","Airtel Money","Banque"]},
 {code:"SL",name:"Sierra Leone",currency:"SLE",networks:["Orange Money","Afrimoney","Banque"]},
 {code:"SN",name:"Sénégal",currency:"XOF",networks:["Wave","Orange Money","Free Money","Banque"]},
 {code:"TG",name:"Togo",currency:"XOF",networks:["TMoney","Flooz","Banque"]},
 {code:"TZ",name:"Tanzanie",currency:"TZS",networks:["M-Pesa","Airtel Money","Tigo Pesa","HaloPesa","Banque"]},
 {code:"UG",name:"Ouganda",currency:"UGX",networks:["MTN MoMo","Airtel Money","Banque"]},
 {code:"US",name:"États-Unis",currency:"USD",networks:["Virement bancaire","Autre moyen convenu"]},
 {code:"ZM",name:"Zambie",currency:"ZMW",networks:["MTN MoMo","Airtel Money","Zamtel Kwacha","Banque"]},
];
const money=(v:number,c:string)=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:0}).format(v)+" "+c;
const label:React.CSSProperties={display:"block",color:"#cbd5e1",fontSize:13,fontWeight:700,margin:"14px 0 6px"};
const field:React.CSSProperties={width:"100%",boxSizing:"border-box",padding:13,borderRadius:10,border:"1px solid #3a506c",background:"#0a1a2e",color:"#f8fafc",fontSize:15};

export default function TransferForm(){
 const [origin,setOrigin]=useState("CI"),[destination,setDestination]=useState("CM");
 const [amount,setAmount]=useState("10000"),[phone,setPhone]=useState(""),[network,setNetwork]=useState("");
 const [email,setEmail]=useState(""),[name,setName]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[created,setCreated]=useState<any>(null);
 const from=countries.find(c=>c.code===origin)!,to=countries.find(c=>c.code===destination)!;
 const n=Number(amount),valid=Number.isFinite(n)&&n>=2800;
 const commission=valid?Math.round(n*.034):0,conversion=valid?Math.round(n*.01):0,payix=valid?Math.round(n*.0323):0,afriService=valid?Math.round(n*.01):0,service=conversion+payix+afriService,total=commission+service,net=valid?n-total:0;
 const referenceRate=from.currency===to.currency?1:
  from.currency==="NGN"&&["XOF","XAF"].includes(to.currency)?0.433:
  ["XOF","XAF"].includes(from.currency)&&to.currency==="NGN"?1/0.433:null;
 const previewRecipient=valid&&referenceRate!==null?net*referenceRate:null;
 const canSubmit=valid&&phone.trim().length>=7&&email.includes("@")&&network.length>0&&origin!==destination&&!busy;
 async function submit(){
  setBusy(true);setError("");
  try{
   const res=await fetch("/api/transfers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({origin,destination,amount:n,phone,network,email,name})});
   const data=await res.json();
   if(!res.ok){setError(data.error==="NO_APPROVED_EXCHANGE_RATE"?"Le taux de change de cette devise n’est pas encore validé. Réessayez ultérieurement.":"Impossible d’enregistrer le transfert. Vérifiez les informations et réessayez.");return;}
   setCreated(data);
  }catch{setError("Connexion indisponible. Réessayez.");}finally{setBusy(false);}
 }
 return <main style={{minHeight:"100vh",background:"#071426",color:"#f8fafc",padding:"24px 14px",fontFamily:"Arial,sans-serif"}}>
 <div style={{maxWidth:1000,margin:"0 auto"}}>
  <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24,gap:12}}>
   <div><div style={{color:"#e5bd67",fontWeight:900,letterSpacing:3}}>AFRIPAY</div><div style={{color:"#aab7c9",fontSize:12,marginTop:5}}>Les transferts africains, simplement</div></div>
   <span style={{border:"1px solid #334155",borderRadius:999,padding:"8px 12px",fontSize:12,color:"#cbd5e1"}}>Transfert sécurisé</span>
  </header>
  {created?<section style={{background:"#10233d",border:"1px solid #263c58",borderRadius:20,padding:24,maxWidth:600,margin:"30px auto"}}>
   <div style={{color:"#e5bd67",fontWeight:800}}>DEMANDE ENREGISTRÉE</div><h1 style={{fontSize:26}}>Finalisez votre paiement</h1>
   <p style={{color:"#cbd5e1"}}>Votre référence de transfert :</p><div style={{fontSize:22,fontWeight:900,letterSpacing:1}}>{created.reference}</div>
   <div style={{background:"#0a1a2e",padding:16,borderRadius:12,marginTop:18}}>
    <div style={{display:"flex",justifyContent:"space-between",margin:"8px 0"}}><span>Montant à payer</span><strong>{money(created.amount,created.currency)}</strong></div>
    <div style={{display:"flex",justifyContent:"space-between",margin:"8px 0"}}><span>Commission transfert (3,4 %)</span><strong>{money(created.commission,created.currency)}</strong></div>
    <div style={{display:"flex",justifyContent:"space-between",margin:"8px 0"}}><span>Traitement conversion (1 %)</span><strong>{money(created.conversionFee,created.currency)}</strong></div>
    <div style={{display:"flex",justifyContent:"space-between",margin:"8px 0"}}><span>Prestataires Payix (3,23 %)</span><strong>{money(created.payixFee,created.currency)}</strong></div>
    <div style={{display:"flex",justifyContent:"space-between",margin:"8px 0"}}><span>Commission service AfriPay (1 %)</span><strong>{money(created.afriServiceFee,created.currency)}</strong></div>
    <div style={{display:"flex",justifyContent:"space-between",margin:"8px 0"}}><span>Total des frais (8,63 %)</span><strong>{money(created.totalFee,created.currency)}</strong></div>
    <div style={{display:"flex",justifyContent:"space-between",margin:"8px 0"}}><span>Montant net converti</span><strong>{money(created.net,created.currency)}</strong></div>
    <div style={{display:"flex",justifyContent:"space-between",margin:"8px 0"}}><span>Taux appliqué</span><strong>1 {created.currency} = {Number(created.exchangeRate).toLocaleString("fr-FR",{maximumFractionDigits:6})} {created.recipientCurrency}</strong></div>
    <div style={{display:"flex",justifyContent:"space-between",margin:"8px 0"}}><span>Montant reçu</span><strong>{money(created.recipientAmount,created.recipientCurrency)}</strong></div>
   </div>
   <p style={{color:"#cbd5e1",lineHeight:1.6}}>Le délai de traitement estimé est de <strong>5 à 30 minutes</strong>, selon la disponibilité du réseau. Vous recevrez un e-mail lorsque votre transfert sera terminé.</p>
   <a href={created.paymentUrl} target="_blank" rel="noreferrer" style={{display:"block",textAlign:"center",padding:15,background:"#e5bd67",color:"#071426",fontWeight:900,textDecoration:"none",borderRadius:10,marginTop:18}}>Procéder au paiement</a>
   <p style={{fontSize:12,color:"#9fb0c5"}}>Conservez votre référence pour suivre votre demande.</p>
  </section>:<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(290px,1fr))",gap:18,alignItems:"start"}}>
   <section style={{background:"#10233d",border:"1px solid #263c58",borderRadius:20,padding:20}}>
    <h1 style={{fontSize:26,margin:"0 0 6px"}}>Envoyer de l’argent</h1><p style={{color:"#aebdd0",fontSize:14,marginTop:0}}>Renseignez les informations du transfert.</p>
    <label style={label}>Pays d’envoi</label><select value={origin} onChange={e=>{setOrigin(e.target.value);setNetwork("");}} style={field}>{countries.map(c=><option key={c.code} value={c.code}>{c.name} ({c.currency})</option>)}</select>
    <label style={label}>Pays de réception</label><select value={destination} onChange={e=>{setDestination(e.target.value);setNetwork("");}} style={field}>{countries.filter(c=>c.code!==origin).map(c=><option key={c.code} value={c.code}>{c.name} ({c.currency})</option>)}</select>
    <label style={label}>Montant à envoyer ({from.currency})</label><input type="number" min="2800" value={amount} onChange={e=>setAmount(e.target.value)} inputMode="numeric" style={field}/>
    <label style={label}>Nom du bénéficiaire (facultatif)</label><input value={name} onChange={e=>setName(e.target.value)} style={field} placeholder="Nom complet"/>
    <label style={label}>Numéro du bénéficiaire</label><input value={phone} onChange={e=>setPhone(e.target.value)} style={field} placeholder="Avec indicatif pays" inputMode="tel"/>
    <label style={label}>Réseau du bénéficiaire</label><select value={network} onChange={e=>setNetwork(e.target.value)} style={field}><option value="">Choisir le réseau</option>{to.networks.map(x=><option key={x}>{x}</option>)}</select>
    <label style={label}>Votre adresse e-mail</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} style={field} placeholder="Pour recevoir la confirmation"/>
   </section>
   <aside style={{background:"#10233d",border:"1px solid #263c58",borderRadius:20,padding:20}}>
    <h2 style={{fontSize:20,marginTop:0}}>Récapitulatif</h2>
    {[["Montant envoyé",valid?money(n,from.currency):"—"],["Commission transfert (3,4 %)",valid?money(commission,from.currency):"—"],["Traitement conversion (1 %)",valid?money(conversion,from.currency):"—"],["Prestataires Payix (3,23 %)",valid?money(payix,from.currency):"—"],["Commission service AfriPay (1 %)",valid?money(afriService,from.currency):"—"],["Total des frais (8,63 %)",valid?money(total,from.currency):"—"],["Net après frais",valid?money(net,from.currency):"—"]].map(([k,v])=><div key={k} style={{display:"flex",justifyContent:"space-between",gap:8,margin:"15px 0",color:"#cbd5e1"}}><span>{k}</span><strong>{v}</strong></div>)}
    <div style={{background:"#0a1a2e",border:"1px solid #344b67",borderRadius:12,padding:14,marginTop:20}}>
     <div style={{fontSize:12,color:"#9fb0c5"}}>Conversion automatique après déduction des frais</div>
     <strong>{from.currency} → {to.currency}</strong>
     <div style={{display:"flex",justifyContent:"space-between",gap:8,margin:"12px 0",color:"#cbd5e1"}}><span>Montant net à convertir</span><strong>{valid?money(net,from.currency):"—"}</strong></div>
     <div style={{display:"flex",justifyContent:"space-between",gap:8,margin:"12px 0",color:"#cbd5e1"}}><span>Taux de référence</span><strong>{referenceRate===null?"À confirmer":`1 ${from.currency} = ${referenceRate.toLocaleString("fr-FR",{maximumFractionDigits:6})} ${to.currency}`}</strong></div>
     <div style={{borderTop:"1px solid #344b67",paddingTop:12,display:"flex",justifyContent:"space-between",gap:8}}><span style={{color:"#e5bd67",fontWeight:800}}>Le bénéficiaire reçoit</span><strong style={{color:"#e5bd67",fontSize:19}}>{previewRecipient===null?"—":money(previewRecipient,to.currency)}</strong></div>
     <p style={{fontSize:12,color:"#9fb0c5",marginBottom:0}}>Le calcul affiché est une estimation basée sur le taux de référence confirmé. Le taux effectivement appliqué est celui validé dans AfriPay.</p>
    </div>
    <p style={{fontSize:13,color:"#cbd5e1",lineHeight:1.6,marginTop:18}}>Délai estimé : <strong>5 à 30 minutes</strong>, selon la disponibilité du réseau. Une confirmation vous sera envoyée par e-mail après finalisation.</p>
    {error&&<p role="alert" style={{color:"#fca5a5",fontSize:13}}>{error}</p>}
    <button disabled={!canSubmit} onClick={submit} style={{width:"100%",marginTop:12,padding:15,border:0,borderRadius:10,background:canSubmit?"#e5bd67":"#526174",color:canSubmit?"#071426":"#d8e0e9",fontWeight:900,fontSize:15}}>{busy?"Enregistrement…":"Continuer vers le paiement"}</button>
    <p style={{fontSize:11,color:"#9fb0c5",lineHeight:1.5}}>Montant minimum : 2 800 {from.currency}. Vérifiez soigneusement le numéro et le réseau du bénéficiaire.</p>
   </aside>
  </div>}
  <footer style={{color:"#71839a",textAlign:"center",fontSize:12,marginTop:24}}>AfriPay · Simplicité, transparence et confiance</footer>
 </div></main>;
}
