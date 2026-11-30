import colors from '../data/arkColors.json';
const names = ['Reddish','Orangish','Yellowish','Greenish','Cyanish','Bluish','Purplish','Pinkish','Brownish','Beige / Cream','Whitish','Grayish','Blackish','Uncategorized'];
export function defaultFamilies() {
  const families = names.map((name,i)=>({id:`family-${i}`,name,colors:[]}));
  for (const c of colors) {
    const [r,g,b] = c.rgb.map(v=>v/255);
    const max=Math.max(r,g,b), min=Math.min(r,g,b), d=max-min, l=(max+min)/2;
    const sat=d ? d/(1-Math.abs(2*l-1)) : 0;
    const h=d ? ((max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360 : 0;
    const i=l<.13?12:l>.88&&sat<.55?10:sat<.16?11:h>=20&&h<65&&l<.42?8:h>=20&&h<75&&l>.65&&sat<.65?9:h<15||h>=345?0:h<45?1:h<70?2:h<165?3:h<195?4:h<255?5:h<300?6:7;
    families[i].colors.push(c.id);
  }
  return families;
}
export function validateFamilies(value) {
  if (!Array.isArray(value)) return defaultFamilies();
  const seen=new Set(), valid=new Set(colors.map(c=>c.id)), keys=new Set();
  const result=value.map(f=>{
    if (!f || typeof f.id!=='string'||keys.has(f.id)||typeof f.name!=='string'||!Array.isArray(f.colors)) throw Error('Invalid color family');
    keys.add(f.id);
    return {...f,colors:f.colors.filter(id=>{if(!valid.has(id)||seen.has(id))return false;seen.add(id);return true;})};
  });
  const missing=colors.filter(c=>!seen.has(c.id)).map(c=>c.id);
  if(missing.length) result.push({id:crypto.randomUUID(),name:'Uncategorized',colors:missing});
  return result;
}
