import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';
beforeEach(()=>localStorage.clear());
test('full demo request, accept, pickup, completion and trip history', async()=>{
 render(<App/>);expect(screen.getByText(/demo trips use sample locations/i)).toBeInTheDocument();
 expect(screen.getByRole('button',{name:/request logo/i})).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Pickup'),{target:{value:'Santa Maria Town Center'}});
 fireEvent.change(screen.getByLabelText('Destination'),{target:{value:'Allan Hancock College'}});
 fireEvent.change(screen.getByLabelText('Payment method'),{target:{value:'zelle'}});
 fireEvent.click(screen.getByRole('button',{name:/request logo/i}));
 await screen.findByText('Ride requested. Waiting for a driver.');
 expect(screen.getByText('Looking for a driver')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Driver'}));
 fireEvent.click(screen.getByRole('button',{name:'Go online'}));
 fireEvent.click(screen.getByRole('button',{name:/accept ride/i}));
 await screen.findByText('Ride accepted.');
 fireEvent.click(screen.getByRole('button',{name:/arrived at pickup/i}));
 await screen.findByText('Arrival sent to rider.');
 fireEvent.click(screen.getByRole('button',{name:'Start trip'}));
 await screen.findByText('Trip started.');
 fireEvent.click(screen.getByRole('button',{name:'Complete trip'}));
 await screen.findByText(/payment collection is not verified/i);
 fireEvent.click(screen.getByRole('button',{name:/trip history/i}));
 expect(screen.getByText('Trip completed')).toBeInTheDocument();
 expect(screen.getByText('Zelle payment unconfirmed')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Rider'}));
 fireEvent.click(screen.getByRole('button',{name:/trip history/i}));
 expect(screen.getByText('Trip completed')).toBeInTheDocument();
});
test('cancel releases pending ride and shows cancellation in history',async()=>{
 render(<App/>);fireEvent.change(screen.getByLabelText('Pickup'),{target:{value:'Santa Maria Town Center'}});fireEvent.change(screen.getByLabelText('Destination'),{target:{value:'Waller Park'}});
 fireEvent.click(screen.getByRole('button',{name:/request logo/i}));await screen.findByText('Ride requested. Waiting for a driver.');
 fireEvent.click(screen.getByRole('button',{name:'Cancel ride'}));await screen.findByText('Ride cancelled.');
 fireEvent.click(screen.getByRole('button',{name:/trip history/i}));expect(screen.getByText('Trip cancelled')).toBeInTheDocument();
});

test('light and dark modes persist and driver has a separate color context',()=>{
 const {unmount}=render(<App/>);expect(document.querySelector('.app-shell')).toHaveAttribute('data-theme','dark');
 fireEvent.click(screen.getByRole('button',{name:'Switch to light mode'}));expect(document.querySelector('.app-shell')).toHaveAttribute('data-theme','light');expect(localStorage.getItem('logo-theme')).toBe('light');
 fireEvent.click(screen.getByRole('button',{name:'Driver'}));expect(document.querySelector('.app-shell')).toHaveAttribute('data-role','driver');unmount();render(<App/>);expect(document.querySelector('.app-shell')).toHaveAttribute('data-theme','light');
});
