import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Taux de référence confirmés pour le lancement. Un taux approuvé dans
// le tableau de bord admin reste prioritaire sur ces valeurs de référence.
const referenceRates: Record<string, number> = {
  "XOF:XAF": 1, "XAF:XOF": 1,
  "NGN:XOF": 0.433, "XOF:NGN": 1 / 0.433,
  "NGN:XAF": 0.433, "XAF:NGN": 1 / 0.433,
  // Taux indicatifs observés le 5 décembre 2026 (marché moyen), à confirmer
  // par l'équipe avant tout décaissement réel.
  "ZMW:XOF": 28.69961749, "XOF:ZMW": 1 / 28.69961749,
  "ZMW:XAF": 28.69961749, "XAF:ZMW": 1 / 28.69961749,
};

const countries: Record<string, { name: string; currency: string }> = {
  CI:{name:"Côte d’Ivoire",currency:"XOF"}, CM:{name:"Cameroun",currency:"XAF"},
  BF:{name:"Burkina Faso",currency:"XOF"}, BJ:{name:"Bénin",currency:"XOF"},
  CD:{name:"Congo-Kinshasa (RDC)",currency:"CDF"}, CG:{name:"Congo-Brazzaville",currency:"XAF"},
  GA:{name:"Gabon",currency:"XAF"}, GH:{name:"Ghana",currency:"GHS"},
  GN:{name:"Guinée Conakry",currency:"GNF"}, IN:{name:"Inde",currency:"INR"},
  KE:{name:"Kenya",currency:"KES"}, ML:{name:"Mali",currency:"XOF"},
  MW:{name:"Malawi",currency:"MWK"}, MZ:{name:"Mozambique",currency:"MZN"},
  NE:{name:"Niger",currency:"XOF"}, NG:{name:"Nigeria",currency:"NGN"},
  RW:{name:"Rwanda",currency:"RWF"}, SL:{name:"Sierra Leone",currency:"SLE"},
  SN:{name:"Sénégal",currency:"XOF"}, TG:{name:"Togo",currency:"XOF"},
  TZ:{name:"Tanzanie",currency:"TZS"}, UG:{name:"Ouganda",currency:"UGX"},
  US:{name:"États-Unis",currency:"USD"}, ZM:{name:"Zambie",currency:"ZMW"},
};

async function ensureSchema(sql: any) {
  await sql`
    CREATE TABLE IF NOT EXISTS afp_exchange_rates (
      id BIGSERIAL PRIMARY KEY, from_currency TEXT NOT NULL, to_currency TEXT NOT NULL,
      rate NUMERIC(24,10) NOT NULL CHECK (rate > 0), source TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','approved','rejected')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), reviewed_at TIMESTAMPTZ NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS afp_transfers (
      id BIGSERIAL PRIMARY KEY, reference TEXT UNIQUE NOT NULL,
      sender_country TEXT NOT NULL, recipient_country TEXT NOT NULL,
      source_currency TEXT NOT NULL, destination_currency TEXT NOT NULL,
      amount NUMERIC(20,2) NOT NULL CHECK (amount >= 2800),
      commission NUMERIC(20,2) NOT NULL, service_fee NUMERIC(20,2) NOT NULL,
      total_fee NUMERIC(20,2) NOT NULL, exchange_rate NUMERIC(24,10),
      recipient_amount NUMERIC(20,2), beneficiary_phone TEXT NOT NULL,
      payout_network TEXT, payment_status TEXT NOT NULL DEFAULT 'pending',
      payout_status TEXT NOT NULL DEFAULT 'not_started', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS sender_email TEXT`;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS conversion_fee NUMERIC(20,2) NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS payix_fee NUMERIC(20,2) NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS afri_service_fee NUMERIC(20,2) NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS sender_name TEXT`;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS payout_completed_at TIMESTAMPTZ`;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS notification_status TEXT NOT NULL DEFAULT 'pending'`;
}

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok:false, error:"DATABASE_UNAVAILABLE" }, { status:503 });
  try {
    const sql=neon(process.env.DATABASE_URL);
    await ensureSchema(sql);
    return NextResponse.json({ ok:true, countries:Object.entries(countries).map(([code,v])=>({code,...v})) }, { headers:{"Cache-Control":"no-store"} });
  } catch {
    return NextResponse.json({ ok:false,error:"DATABASE_UNAVAILABLE" },{status:503});
  }
}

export async function POST(request: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok:false,error:"DATABASE_UNAVAILABLE" },{status:503});
  try {
    const body = await request.json() as Record<string, unknown>;
    const origin=String(body.origin||"").toUpperCase();
    const destination=String(body.destination||"").toUpperCase();
    const amount=Number(body.amount);
    const email=String(body.email||"").trim().toLowerCase();
    const name=String(body.name||"").trim().slice(0,120);
    const phone=String(body.phone||"").trim().slice(0,32);
    const network=String(body.network||"").trim().slice(0,80);
    if (!countries[origin] || !countries[destination] || origin===destination ||
        !Number.isFinite(amount) || amount<2800 || amount>100000000 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length<7 || !network) {
      return NextResponse.json({ok:false,error:"INVALID_TRANSFER_DETAILS"},{status:400});
    }
    const sql=neon(process.env.DATABASE_URL);
    await ensureSchema(sql);
    const from=countries[origin], to=countries[destination];
    let fxRate=1;
    if(from.currency!==to.currency){
      const approved=await sql`
        SELECT rate::text FROM afp_exchange_rates
        WHERE from_currency=${from.currency} AND to_currency=${to.currency} AND status='approved'
        ORDER BY reviewed_at DESC NULLS LAST, created_at DESC LIMIT 1
      `;
      const referenceRate=referenceRates[`${from.currency}:${to.currency}`];
      if(!approved.length && !referenceRate) return NextResponse.json({ok:false,error:"NO_APPROVED_EXCHANGE_RATE",fromCurrency:from.currency,toCurrency:to.currency},{status:409});
      fxRate=approved.length?Number(approved[0].rate):referenceRate;
      if(!Number.isFinite(fxRate)||fxRate<=0) return NextResponse.json({ok:false,error:"INVALID_APPROVED_RATE"},{status:503});
    }
    const commission=Math.round(amount*0.034); // 3,4 % commission de transfert
    const conversionFee=Math.round(amount*0.01); // 1 % traitement conversion
    const payixFee=Math.round(amount*0.0323); // 3,23 % prestataires Payix
    const afriServiceFee=Math.round(amount*0.01); // 1 % commission service AfriPay
    const serviceFee=conversionFee+payixFee+afriServiceFee;
    const totalFee=commission+serviceFee;
    const net=amount-totalFee;
    const recipientAmount=Math.round(net*fxRate);
    const reference="AFP-"+randomUUID().replace(/-/g,"").slice(0,12).toUpperCase();
    await sql`
      INSERT INTO afp_transfers
      (reference,sender_country,recipient_country,source_currency,destination_currency,amount,
       commission,service_fee,total_fee,conversion_fee,payix_fee,afri_service_fee,exchange_rate,recipient_amount,beneficiary_phone,payout_network,
       sender_email,sender_name,payment_status,payout_status,notification_status)
      VALUES (${reference},${origin},${destination},${from.currency},${to.currency},${amount},
       ${commission},${serviceFee},${totalFee},${conversionFee},${payixFee},${afriServiceFee},${fxRate},${recipientAmount},${phone},${network},
       ${email},${name},'pending','not_started','pending')
    `;
    return NextResponse.json({
      ok:true,reference,amount,currency:from.currency,commission,conversionFee,payixFee,afriServiceFee,serviceFee,totalFee,net,
      exchangeRate:fxRate,recipientAmount,recipientCurrency:to.currency,
      paymentUrl:"https://link.saspay.me/inqkojdrhqq",
      message:"Transfert enregistré. Finalisez le paiement pour lancer le traitement."
    },{status:201,headers:{"Cache-Control":"no-store"}});
  } catch {
    return NextResponse.json({ok:false,error:"TRANSFER_CREATION_FAILED"},{status:503});
  }
}
