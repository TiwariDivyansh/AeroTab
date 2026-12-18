export const siteOrigins=Object.freeze({
  google:['https://www.google.com/*','https://www.google.co.in/*','https://www.google.co.uk/*','https://www.google.ca/*','https://www.google.com.au/*'],
  youtube:['https://www.youtube.com/*']
});

export async function findCities(query,fetcher=fetch){
  const url=new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.search=new URLSearchParams({name:query,count:'5',language:'en',format:'json'});
  const response=await fetcher(url,{signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('City lookup failed');
  const result=await response.json();
  return (result.results||[]).filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)).map(p=>({name:[p.name,p.admin1,p.country].filter(Boolean).join(', '),latitude:p.latitude,longitude:p.longitude}));
}

export async function readWeather(loc,unit,force=false,fetcher=fetch){
  const key='aero-weather-'+loc.latitude+'-'+loc.longitude+'-'+unit;
  let data;
  try{const cache=JSON.parse(localStorage.getItem(key)||'null');if(!force&&cache&&Date.now()-cache.time<30*60*1000)data=cache.data}catch{}
  if(!data){
    const url=new URL('https://api.open-meteo.com/v1/forecast');
    url.search=new URLSearchParams({latitude:loc.latitude,longitude:loc.longitude,current:'temperature_2m,weather_code',temperature_unit:unit==='imperial'?'fahrenheit':'celsius'});
    const response=await fetcher(url,{signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error('Weather unavailable');data=await response.json();
    try{localStorage.setItem(key,JSON.stringify({time:Date.now(),data}))}catch{}
  }
  const temp=data.current?.temperature_2m,code=data.current?.weather_code;
  if(!Number.isFinite(temp))throw Error('Weather unavailable');
  return {temperature:Math.round(temp)+'°'+(unit==='imperial'?'F':'C'),icon:code===0?'☀':code<=3?'☁':code>=71&&code<=77?'❄':'☂'};
}
