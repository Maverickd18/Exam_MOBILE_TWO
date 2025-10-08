import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';

@Component({
  selector: 'app-button',
  templateUrl: './button.component.html',
  styleUrls: ['./button.component.scss'],
  standalone: false,
})
export class ButtonComponent implements OnInit {

  @Input() label: string = ''; // Texto del botón
  @Input() waittext: string = ''; // Texto cuando está en espera
  @Input() type: 'submit' | 'button' = 'button';
  @Input() variant: 'text' | 'outline' | 'gradient' = 'text'; // Tipos de estilo
  @Input() disabled: boolean = false;
  @Input() loading: boolean = false;

  @Output() clickEvent = new EventEmitter<void>();

  constructor() {}

  ngOnInit() {}

  handleClick() {
    if (!this.disabled && !this.loading) {
      this.clickEvent.emit();
    }
  }
}
