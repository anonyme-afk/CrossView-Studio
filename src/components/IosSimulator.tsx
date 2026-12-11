import { useEffect, useState } from 'react';
import {
  App as KApp,
  Badge,
  Block,
  BlockTitle,
  Button,
  Card,
  Checkbox,
  Fab,
  List,
  ListInput,
  ListItem,
  Navbar,
  Page,
  Range,
  Searchbar,
  Segmented,
  SegmentedButton,
  Sheet,
  Tabbar,
  TabbarLink,
  Toggle,
  Toolbar,
} from 'konsta/react';
import {
  Bell,
  Compass,
  Headphones,
  Keyboard,
  Lightbulb,
  Speaker,
  Heart,
  Home,
  MapPin,
  Plus,
  Settings,
  ShoppingBag,
  User,
  Wifi,
} from 'lucide-react';
import type { Ide } from '../hooks/useIde';

// Native-looking iOS app rendered with Konsta UI (iOS 26 look & feel,
// MIT licensed). This is what the iPhone frame shows when no project
// preview is running: a real Cupertino home screen with navigation,
// lists, controls, a sheet and a tab bar.

type Tab = 'home' | 'explore' | 'cart' | 'profile';

interface IosSimulatorProps {
  ide: Ide;
}

function ProductIcon({ name }: { name: string }) {
  if (name.includes('Casque')) return <Headphones size={17} />;
  if (name.includes('Enceinte')) return <Speaker size={17} />;
  if (name.includes('Lampe')) return <Lightbulb size={17} />;
  return <Keyboard size={17} />;
}

export function IosSimulator({ ide }: IosSimulatorProps) {
  const [tab, setTab] = useState<Tab>('home');
  const [search, setSearch] = useState('');
  const [notifications, setNotifications] = useState(true);
  const [wifiOnly, setWifiOnly] = useState(false);
  const [radius, setRadius] = useState(12);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [liked, setLiked] = useState<Record<string, boolean>>({ 'Casque Studio': true });
  const [gps, setGps] = useState<string | null>(null);

  // The GPS slider in the preview strip can push coordinates here.
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ lat: number; lng: number }>).detail;
      setGps(`${detail.lat.toFixed(4)}, ${detail.lng.toFixed(4)}`);
    };
    window.addEventListener('crossview:gps', handler);
    return () => window.removeEventListener('crossview:gps', handler);
  }, []);

  const products = [
    { name: 'Casque Studio', price: '129,90 €', color: '#3279f9' },
    { name: 'Enceinte Mini', price: '69,00 €', color: '#e8b14c' },
    { name: 'Lampe Nord', price: '44,50 €', color: '#57cc99' },
    { name: 'Clavier Slim', price: '89,00 €', color: '#f2686b' },
  ];
  const visible = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  const toggleLike = (name: string) => {
    setLiked((prev) => ({ ...prev, [name]: !prev[name] }));
    ide.localLog(`Favori ${liked[name] ? 'retiré' : 'ajouté'} : ${name}`);
  };

  return (
    <KApp theme="ios" className="h-full">
      <Page className="bg-[#f2f2f7]">
        {tab === 'home' && (
          <>
            <Navbar
              title="Boutique"
              right={<Badge>3</Badge>}
            />
            <Searchbar
              placeholder="Rechercher"
              value={search}
              onInput={(e: React.FormEvent<HTMLInputElement>) => setSearch((e.target as HTMLInputElement).value)}
              onClear={() => setSearch('')}
            />

            <BlockTitle>À la une</BlockTitle>
            <Card className="mx-4 overflow-hidden">
              <div className="bg-gradient-to-br from-accent-500 to-[#7c4dff] px-4 py-4 text-white">
                <div className="text-[11px] font-medium uppercase tracking-wider opacity-80">
                  Collection
                </div>
                <div className="mt-0.5 text-[19px] font-bold leading-tight">Nouvelle collection</div>
                <div className="mt-1 text-[12px] opacity-85">Livraison offerte dès 50 €</div>
                <Button
                  small
                  rounded
                  className="mt-3 k-color-brand-primary"
                  onClick={() => setSheetOpen(true)}
                >
                  Voir
                </Button>
              </div>
            </Card>

            <BlockTitle>Produits</BlockTitle>
            <List strong inset className="mb-4">
              {visible.map((product) => (
                <ListItem
                  key={product.name}
                  title={product.name}
                  subtitle={product.price}
                  media={
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm"
                      style={{
                        background: `linear-gradient(135deg, ${product.color}, ${product.color}99)`,
                      }}
                    >
                      <ProductIcon name={product.name} />
                    </span>
                  }
                  after={
                    <button
                      type="button"
                      onClick={() => toggleLike(product.name)}
                      aria-label={`Favori ${product.name}`}
                      className="p-1"
                    >
                      <Heart
                        size={18}
                        className={liked[product.name] ? 'fill-red-500 text-red-500' : 'text-black/30'}
                      />
                    </button>
                  }
                />
              ))}
              {visible.length === 0 && <ListItem title="Aucun résultat" />}
            </List>

            <Fab
              className="fixed bottom-16 right-4"
              icon={<Plus size={22} />}
              onClick={() => setSheetOpen(true)}
            />
          </>
        )}

        {tab === 'explore' && (
          <>
            <Navbar title="Explorer" />
            <Block>
              <Segmented strong>
                <SegmentedButton active>Autour</SegmentedButton>
                <SegmentedButton>Populaire</SegmentedButton>
                <SegmentedButton>Nouveau</SegmentedButton>
              </Segmented>
            </Block>
            <BlockTitle>Près de vous</BlockTitle>
            <List strong inset>
              <ListItem
                title="Paris"
                subtitle={gps ?? '48.8566, 2.3522'}
                after={<MapPin size={16} className="text-accent-500" />}
              />
              <ListItem title="Lyon" subtitle="45.7640, 4.8357" />
              <ListItem title="Bordeaux" subtitle="44.8378, -0.5792" />
            </List>
            <Block>
              <div className="flex items-center gap-3 rounded-2xl bg-white p-4">
                <Compass size={26} className="text-accent-500" />
                <div>
                  <div className="text-[14px] font-semibold">Découvrir la région</div>
                  <div className="text-[12px] text-black/50">12 lieux recommandés</div>
                </div>
              </div>
            </Block>
          </>
        )}

        {tab === 'cart' && (
          <>
            <Navbar title="Panier" />
            <List strong inset className="mt-2">
              {products.slice(0, 2).map((p) => (
                <ListItem key={p.name} title={p.name} after={p.price} />
              ))}
            </List>
            <Block className="mt-2">
              <div className="mb-2 flex justify-between text-[15px] font-semibold">
                <span>Total</span>
                <span>198,90 €</span>
              </div>
              <Button large className="w-full" onClick={() => setSheetOpen(true)}>
                Commander
              </Button>
            </Block>
          </>
        )}

        {tab === 'profile' && (
          <>
            <Navbar title="Profil" />
            <Block className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-500/15">
                <User size={26} className="text-accent-500" />
              </div>
              <div>
                <div className="text-[17px] font-semibold">Développeur</div>
                <div className="text-[13px] text-black/50">dev@crossview.studio</div>
              </div>
            </Block>
            <List strong inset>
              <ListItem
                title="Notifications"
                after={
                  <Toggle checked={notifications} onChange={() => setNotifications((v) => !v)} />
                }
              >
                <Bell size={16} />
              </ListItem>
              <ListItem
                title="Wi-Fi uniquement"
                after={<Toggle checked={wifiOnly} onChange={() => setWifiOnly((v) => !v)} />}
              >
                <Wifi size={16} />
              </ListItem>
              <ListItem title="Réglages" link after={<Settings size={16} className="text-black/30" />} />
            </List>
            <BlockTitle>Préférences</BlockTitle>
            <Block>
              <div className="mb-1 flex justify-between text-[13px] text-black/60">
                <span>Rayon d'arrondi</span>
                <span>{radius}px</span>
              </div>
              <Range
                min={0}
                max={24}
                value={radius}
                onInput={(e: React.FormEvent<HTMLInputElement>) =>
                  setRadius(Number(e.currentTarget.value))
                }
              />
              <ListInput
                label="Pseudo"
                placeholder="Votre nom"
                defaultValue="dev"
                className="mt-3"
              />
              <label className="mt-3 flex items-center gap-2 text-[14px] text-black/70">
                <Checkbox
                  checked={notifications}
                  onChange={() => setNotifications((v) => !v)}
                />
                Recevoir les nouveautés
              </label>
            </Block>
          </>
        )}

        <Sheet
          opened={sheetOpen}
          onBackdropClick={() => setSheetOpen(false)}
          className="pb-safe"
        >
          <Toolbar className="justify-between">
            <span className="text-[17px] font-semibold">Nouvelle commande</span>
            <Button small onClick={() => setSheetOpen(false)}>
              Fermer
            </Button>
          </Toolbar>
          <Block>
            <p className="mb-3 text-[14px] text-black/60">
              Votre panier sera validé sur l'appareil simulé. Paiement de démonstration.
            </p>
            <List strong inset>
              <ListItem title="Livraison express" after="4,90 €" />
              <ListItem title="Retrait en magasin" after="Gratuit" />
            </List>
            <Button
              large
              className="mt-4 w-full"
              onClick={() => {
                setSheetOpen(false);
                ide.localLog('Commande simulée validée sur iOS');
              }}
            >
              Payer
            </Button>
          </Block>
        </Sheet>

        <Toolbar className="bottom-0 w-full justify-center pb-1">
          <Tabbar labels icons className="w-full">
            <TabbarLink
              active={tab === 'home'}
              onClick={() => setTab('home')}
              icon={<Home size={22} />}
              label="Accueil"
            />
            <TabbarLink
              active={tab === 'explore'}
              onClick={() => setTab('explore')}
              icon={<Compass size={22} />}
              label="Explorer"
            />
            <TabbarLink
              active={tab === 'cart'}
              onClick={() => setTab('cart')}
              icon={
                <span className="relative">
                  <ShoppingBag size={22} />
                  <Badge colors={{ bg: "bg-accent-500" }} className="absolute -right-2 -top-1.5">
                    2
                  </Badge>
                </span>
              }
              label="Panier"
            />
            <TabbarLink
              active={tab === 'profile'}
              onClick={() => setTab('profile')}
              icon={<User size={22} />}
              label="Profil"
            />
          </Tabbar>
        </Toolbar>
      </Page>
    </KApp>
  );
}
