import {mountOptics} from './role-flow.js?v=7';
import {buildMark} from './optical-model.js';

mountOptics(document.querySelector('.company-wave'),'mark',buildMark);
