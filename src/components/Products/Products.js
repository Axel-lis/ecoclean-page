import { WHATSAPP } from '../../constants';
import { seedCatalog } from '../../domain/commerce.mjs';
import percarbonato from '../../assets/banners/percarbonato.jpg';
import bicarbonato from '../../assets/banners/bicarbonato.jpg';
import vinagre from '../../assets/banners/vinagre.jpg';
import magicpowder from '../../assets/banners/magicpowder.jpg';
import borax from '../../assets/banners/borax.jpg';
import tierra from '../../assets/banners/tierra.jpg';
import './products.css';

const images = { 'magicpowder.jpg': magicpowder, 'percarbonato.jpg': percarbonato, 'bicarbonato.jpg': bicarbonato, 'vinagre.jpg': vinagre, 'borax.jpg': borax, 'tierra.jpg': tierra };
const products = seedCatalog.filter(p => p.active).map(p => ({ ...p, img: images[p.image] }));

function Products() {
  return (
    <section id="products" className="section products">
      <div className="container">
        <div className="products__header">
          <span className="section-label">Productos estrella</span>
          <h2 className="section-title">Lo esencial para una limpieza consciente</h2>
          <p className="section-subtitle">Cada producto tiene un propósito. Te explicamos para qué sirve y cómo usarlo.</p>
        </div>
        <div className="products__grid">
          {products.map((p) => (
            <div key={p.id} className="card products__card">
              {p.img ? <img src={p.img} alt={p.name} className="products__img" loading="lazy" /> : <p>Fotografía pendiente de confirmación</p>}
              <div className="products__body">
                <h3 className="products__name">{p.name}</h3>
                <p className="products__desc">{p.description}</p>
                <a
                  href={WHATSAPP.product(p.name)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-whatsapp btn-sm"
                >
                  Consultar este producto
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Products;
