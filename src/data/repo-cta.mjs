// The "Star on GitHub" prompt in the footer. Off unless site.json sets repoCta to true,
// so portfolios made from the template don't advertise someone else's repo.
import {loadConfig} from './config.mjs';

export const starPath='m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2Z';
export function repoCta(site){
 if(site?.repoCta!==true)return null;
 const repo='https://github.com/'+loadConfig().repository;
 return {text:'Open source. If it helps, a star lets others find it.',star:repo,fork:repo+'/fork',template:repo+'/generate'};
}
