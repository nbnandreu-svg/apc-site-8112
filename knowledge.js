import {mountOptics} from './role-flow.js?v=7';
import {buildBook} from './book-shape.js';

mountOptics(document.querySelector('.knowledge canvas'),'book',buildBook);
