// Field commissions are optional once-per-save rewards from recorded catches.
const COMMISSIONS = [
  {id:'reef', name:'Reef census', target:3, reward:55, measure:p=>['silverling','coralParrot','kelpGrouper','sandSkate','needleBarracuda'].filter(id=>p.discovered[id]).length, detail:'Discover three reef species.'},
  {id:'vent', name:'Vent survey', target:3, reward:160, measure:p=>['glassMinnow','ribbonEel','roseBatfish','ventSturgeon'].filter(id=>p.discovered[id]).length, detail:'Discover three Sanctuary residents.'},
  {id:'crown', name:'Seal of the Sanctuary', target:1, reward:300, measure:p=>p.discovered.abyssalMonarch?.count ?? 0, detail:'Land the Abyssal Monarch.'},
];

export function commissions(p) {
  return COMMISSIONS.map(({measure,...c})=>({...c, progress:Math.min(c.target,measure(p)), paid:!!p.cashIns?.[c.id]}));
}

export function claimCommission(p,id) {
  const c=commissions(p).find(c=>c.id===id);
  if(!c || c.paid || c.progress<c.target) return false;
  (p.cashIns ??= {})[id]=true;
  p.coins+=c.reward;
  return true;
}
