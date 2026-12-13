export const ROOM_CONCEPT_FOR_EVERYONE = true;

export const ROOM_CONCEPT_COOKIE = 'frogress_room';

export const ROOM_NIGHT_START_HOUR = 20;
export const ROOM_NIGHT_END_HOUR = 6;
export const ROOM_NIGHT_ATTRIBUTE = 'data-room-night';
export const ROOM_DARK_ATTRIBUTE = 'data-room-dark';

export const ROOM_NIGHT_SCRIPT = `(function(){try{var h=new Date().getHours();if(h>=${ROOM_NIGHT_START_HOUR}||h<${ROOM_NIGHT_END_HOUR})document.documentElement.setAttribute('${ROOM_NIGHT_ATTRIBUTE}','')}catch(e){}})();`;
