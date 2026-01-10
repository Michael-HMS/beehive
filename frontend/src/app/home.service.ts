import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class HomeService {
   constructor(private http: HttpClient) { }

   getHome() : Observable<any> {
return this.http.get('/api/home');

   }

}
