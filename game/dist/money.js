const currency = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', trailingZeroDisplay: 'stripIfInteger',
});

export const formatMoney = amount => currency.format(amount);

// A ride reserves its quoted fare on the tender chosen at boarding.
export function availableCents(sim, method, bank=sim.bank) {
  const balance=method==='card' ? bank?.checking ?? 0 : Math.round(sim.cash*100);
  const held=(sim.ridePaymentMethod || 'cash')===method ? sim.rideHoldCents || 0 : 0;
  return Math.max(0,balance-held);
}

export function purchaseLimit(sim) {
  if(sim.infiniteMoney)return Infinity;
  return Math.max(availableCents(sim,'card'),availableCents(sim,'cash'))/100;
}

export function paymentMethod(sim, amount) {
  const cents=Math.round(amount*100);
  if(!Number.isFinite(amount) || !Number.isSafeInteger(cents) || amount<0)return null;
  const preferred=sim.bank?.preferredPayment==='cash' || !sim.bank ? 'cash' : 'card';
  if(sim.infiniteMoney)return preferred;
  const other=preferred==='card'?'cash':'card';
  if(availableCents(sim,preferred)>=cents)return preferred;
  return availableCents(sim,other)>=cents ? other : null;
}

export function payFor(sim, amount, label, method=paymentMethod(sim,amount)) {
  const cents=Math.round(amount*100);
  if(!Number.isFinite(amount) || !Number.isSafeInteger(cents) || amount<0)return null;
  if(method!=='cash' && !(method==='card' && sim.bank))return null;
  if(sim.infiniteMoney)return method;
  if(cents>availableCents(sim,method))return null;
  if(method==='card'){
    const clock=sim.bankClock?.() ?? '';
    sim.bank.sync(sim.cash,clock);
    sim.bank.checking-=cents;
    if(cents)sim.bank.addEntry(label,-cents,clock,'Debit card');
  }else sim.cash=(Math.round(sim.cash*100)-cents)/100;
  return method;
}
