import { defineConfig } from 'astro/config';
import {siteUrl,siteBasePath} from './src/data/content.mjs';
const url=siteUrl();
export default defineConfig({output:'static',trailingSlash:'always',...(url?{site:new URL(url).origin,base:siteBasePath()||'/'}:{})});
