# Erpone SDK

[Erpone.az](https://erpone.az) ERP sistemi üçün TypeScript SDK. Əlavə asılılıq yoxdur, Node.js 20.19+ tələb olunur.

[English](README.md)

## Modullar

| Modul | Nə edir |
|---|---|
| `signatures` | Qaimə, ödəniş, transfer, sifariş, qaytarma və digər sənədlərin (9 növ) SİMA ilə imzalanması; satıcı və alıcı ayrıca, link WhatsApp ilə |
| `formalDocuments` | 2–20 tərəfli müqavilə və aktlar: hüquqi şəxs, fərdi sahibkar, vətəndaş; hər tərəf FİN-ə bağlıdır |
| `verification` | Sənədin həqiqiliyinin nömrə və ya hash ilə, API açarsız yoxlanması |
| `assistant` | Azərbaycan dilində əmrlər; dəyişiklik plan kimi qayıdır və addım-addım təsdiqdən sonra icra olunur |
| `agents` | Stok, maliyyə, satış və qiymət agentləri; satınalma, xatırlatma və qiymət təkliflərini təsdiqə verir |
| `orders` | Stok yoxlaması → qaimə → çatdırılma → ödəniş axını; dayananda dəqiq çatışmazlıq siyahısı |
| `subsidies` | EKTİS aktları: 25% nağd, 75% təyinatlı balans; təyinatlı vəsaitin nağdlaşdırılmasını server rədd edir |
| `depositActs` | Verən və alan tərəfin ayrıca təsdiqi olan depozit aktları |
| `network` | Mağaza şəbəkəsi üzrə göndəriş, qəbul, qaytarma, qalıq və satış |
| `inventory` | Oflayn sayım və transfer; filialın icazəsi çatmadıqda təsdiq sorğusu yaranır |
| `automation` | Cədvəl, hadisə və webhook ilə işləyən avtomatlaşdırma, sınaq icrası ilə |
| `analytics` | Satış proqnozu, stokun bitmə tarixi, müştəri riski və marja |

`invoices` və `payments` gündəlik əməliyyatlar üçündür.

## Başlanğıc

API açarını şirkət administratoru paneldə yaradır. Açarı minimal rollu ayrıca istifadəçiyə bağlayın, yalnız lazım olan modulları seçin və bitmə tarixi qoyun.

```ts
import { Erpone } from '@erpone/sdk';

const erp = new Erpone({ apiKey: process.env.ERPONE_API_KEY });
await erp.signatures.share('INVOICE', invoiceId, { party: 'buyer', phone });
```

Quraşdırma, nümunələr və təkrar sorğu qaydaları [README.md](README.md) faylındadır.

MIT © Elgun Gasimov. Lisenziya yalnız SDK-ya aiddir, Erpone.az platformasına yox.
