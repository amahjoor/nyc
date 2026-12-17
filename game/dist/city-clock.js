import {DAY_HOURS,LATITUDE,SOLAR_DECLINATION,SOLAR_NOON} from './atmosphere.js';

export const DAY_SECONDS=67*60;
export const NIGHT_SPEED=1.375;

// Use the two horizon crossings of the same July sun that lights the city.
// A watch, a train timetable and the sky still speak in 24-hour local time.
const halfDay=Math.acos(-Math.tan(LATITUDE)*Math.tan(SOLAR_DECLINATION))*12/Math.PI;
export const SUNRISE=SOLAR_NOON-halfDay;
export const SUNSET=SOLAR_NOON+halfDay;
const light=SUNSET-SUNRISE,dark=DAY_HOURS-light;
export const DAYLIGHT_SECONDS=DAY_SECONDS*light*NIGHT_SPEED/(light*NIGHT_SPEED+dark);

// The density (real seconds per game hour) is a periodic cubic spline.
// Two-hour ramps straddle dawn and dusk. Each ramp moves 3/16 hour's
// worth of density across the horizon. Solve for the two plateaus so the
// *averages* retain the requested speed ratio after smoothing.
const radius=1,spill=2*radius*3/16;
const contrast=(DAYLIGHT_SECONDS/light-(DAY_SECONDS-DAYLIGHT_SECONDS)/dark)/
  (1-spill/light-spill/dark);
const night=(DAY_SECONDS-light*contrast)/DAY_HOURS;
const day=night+contrast;

function ramp(offset){
  const t=(offset+radius)/(2*radius);
  return t<=0?0:t>=1?1:t*t*(3-2*t);
}
function integral(offset){
  const t=(offset+radius)/(2*radius);
  return t<=0?0:t>=1?offset:radius*t*t*t*(2-t);
}
function density(h){
  return night+contrast*(ramp(h-SUNRISE)-ramp(h-SUNSET));
}
function phase(h){
  return night*h+contrast*(integral(h-SUNRISE)-integral(h-SUNSET));
}

// Advance through the integral, never by multiplying dt by a sampled
// speed. Crossing a ramp in one large step gives the same result as
// crossing it in thousands of frames. Keep whole days for the weekday.
export function clockSeconds(hours){
  const days=Math.floor(hours/DAY_HOURS);
  return days*DAY_SECONDS+phase(hours-days*DAY_HOURS);
}

const morning=phase(SUNRISE-radius),evening=phase(SUNSET+radius);
const midday=phase(SOLAR_NOON);
export function clockHours(seconds){
  const days=Math.floor(seconds/DAY_SECONDS);
  const s=seconds-days*DAY_SECONDS;
  let h;
  if(s<=morning)h=s/night;
  else if(s>=evening)h=DAY_HOURS+(s-DAY_SECONDS)/night;
  else{
    // Exact on the long daylight plateau. In the short transition
    // zones use the positive derivative to invert the curve.
    h=SOLAR_NOON+(s-midday)/day;
    if(h<SUNRISE+radius || h>SUNSET-radius){
      for(let i=0;i<5;i++){
        const error=phase(h)-s;
        if(Math.abs(error)<1e-11)break;
        h-=error/density(h);
      }
    }
  }
  return days*DAY_HOURS+h;
}

export function advanceHours(hours,elapsed){
  return clockHours(clockSeconds(hours)+elapsed);
}
