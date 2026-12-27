'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Cpu,
  HardDrive,
  MemoryStick,
  MessageCircle,
  Monitor,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  Brand,
  Category,
  DesignThemeId,
  Language,
  Offer,
  Product,
  UseCaseTag,
} from '../../types/store';
import {
  formatSyp,
  formatUsd,
  convertUsdToSyp,
  getProductGalleryImages,
  resolveProductPricing,
} from '../../utils/storeLogic';
import { defaultVariantId, isRequestableVariant, isVariantFamily, selectedVariant, validVariantItems, variantGallery } from '../../lib/variant-selection';
import { specificationRows } from '../../lib/product-specifications';
import { ProductVisual } from '../visuals/ProductVisual';
import { CountdownBadge } from './CountdownBadge';
import { ProductCard } from './ProductCard';
import { StorefrontView } from './StoreHeader';

interface ProductDetailPageProps {
  product: Product;
  allProducts: Product[];
  categories: Category[];
  brands: Brand[];
  useCaseTags: UseCaseTag[];
  offers: Offer[];
  usdToSypRate: number;
  nowMs: number;
  lang: Language;
  themeId: DesignThemeId;
  onNavigate: (
    view: StorefrontView,
    categoryId?: string,
    subcategoryId?: string,
    useCaseId?: string
  ) => void;
  onSelectProduct: (productId: string) => void;
  onRequestProduct: (product: Product, variantId?: string | null) => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  allProducts,
  categories,
  brands,
  useCaseTags,
  offers,
  usdToSypRate,
  nowMs,
  lang,
  themeId,
  onNavigate,
  onSelectProduct,
  onRequestProduct,
}) => {
  const [selectedImageIdx, setSelectedImageIdx] = useState<number>(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(() => defaultVariantId(product));
  const [isZoomActive, setIsZoomActive] = useState(false);
  const [zoomCoords, setZoomCoords] = useState<{ x: number; y: number }>({
    x: 50,
    y: 50,
  });
  const imageContainerRef = useRef<HTMLDivElement>(null);

  const brand = brands.find((b) => b.id === product.brandId);
  const category = categories.find((c) => c.id === product.categoryId);
  const subcategory = categories.find((c) => c.id === product.subcategoryId);
  const variantFamily = isVariantFamily(product);
  const variantItems = validVariantItems(product);
  const activeVariant = selectedVariant(product, selectedVariantId);
  const canRequest = variantFamily ? Boolean(activeVariant && isRequestableVariant(activeVariant)) : product.availability !== 'OUT_OF_STOCK';
  const pricing = resolveProductPricing(product, variantFamily ? [] : offers, usdToSypRate, nowMs);
  useEffect(() => {
    setSelectedVariantId(defaultVariantId(product));
    setSelectedImageIdx(0);
  }, [product]);

  const productUseCases = useCaseTags.filter((u) =>
    product.useCaseIds.includes(u.id)
  );

  const galleryKeys = variantGallery(product, activeVariant?.id ?? null, getProductGalleryImages(product));
  const safeSelectedIdx =
    selectedImageIdx >= 0 && selectedImageIdx < galleryKeys.length
      ? selectedImageIdx
      : 0;
  const activeVisualKey = galleryKeys[safeSelectedIdx] ?? product.primaryImage;

  const relatedProducts = allProducts
    .filter(
      (p) =>
        p.id !== product.id &&
        (p.subcategoryId === product.subcategoryId ||
          p.categoryId === product.categoryId)
    )
    .slice(0, 6);

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!imageContainerRef.current) return;
    const rect = imageContainerRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;

    const clampedX = Math.max(8, Math.min(92, rawX));
    const clampedY = Math.max(8, Math.min(92, rawY));

    setZoomCoords({ x: clampedX, y: clampedY });
  };

  return (
    <div className="max-w-[1600px] mx-auto px-4 lg:px-6 py-5 space-y-7">
      {/* Breadcrumb & Back Link */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <nav
          className="flex min-w-0 max-w-full items-center flex-wrap gap-1.5 text-xs text-slate-500"
          aria-label="Breadcrumb"
        >
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="hover:text-[#8E4DEB] font-semibold"
          >
            {lang === 'ar' ? 'الرئيسية' : 'Home'}
          </button>
          <span>/</span>
          {category && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('category', category.id)}
                className="hover:text-[#8E4DEB] font-semibold"
              >
                {category.name[lang]}
              </button>
              <span>/</span>
            </>
          )}
          {subcategory && (
            <>
              <button
                type="button"
                onClick={() =>
                  onNavigate('category', category?.id ?? 'ALL', subcategory.id)
                }
                className="hover:text-[#8E4DEB] font-semibold"
              >
                {subcategory.name[lang]}
              </button>
              <span>/</span>
            </>
          )}
          <span className="max-w-full font-bold text-[#111318] truncate">
            {product.name[lang]}
          </span>
        </nav>

        <button
          type="button"
          onClick={() =>
            onNavigate(
              'category',
              product.categoryId,
              product.subcategoryId ?? 'ALL'
            )
          }
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8E4DEB] hover:text-[#111318] transition-colors"
        >
          <BackIcon className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? 'العودة إلى القسم' : 'Back to Category'}</span>
        </button>
      </div>

      {/* Main Product Showcase Module */}
      <div
        className={`bg-white p-5 lg:p-7 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start ${
          themeId === 'contrast'
            ? 'rounded-none border-2 border-[#111318]'
            : 'rounded-xl border border-slate-200/90'
        }`}
      >
        {/* Left/Right: Product Image Gallery with Contained In-Image Zoom (5 Columns — Never Overlaps Info Column) */}
        <div className="lg:col-span-5 space-y-3 relative">
          <div
            ref={imageContainerRef}
            data-testid="pdp-main-image-container"
            data-zoom-active={isZoomActive ? 'true' : 'false'}
            onMouseEnter={() => setIsZoomActive(true)}
            onMouseLeave={() => {
              setIsZoomActive(false);
              setZoomCoords({ x: 50, y: 50 });
            }}
            onMouseMove={handleMouseMove}
            onClick={() => setIsZoomActive((prev) => !prev)}
            className={`relative aspect-[4/3] w-full rounded-xl bg-[#F8F7FA] border-2 transition-colors overflow-hidden select-none ${
              isZoomActive
                ? 'border-[#8E4DEB] cursor-zoom-out'
                : 'border-slate-200/90 cursor-zoom-in'
            }`}
          >
            <div
              data-testid="pdp-zoom-stage"
              className="w-full h-full transition-transform duration-100 ease-out will-change-transform"
              style={{
                transformOrigin: `${zoomCoords.x}% ${zoomCoords.y}%`,
                transform: isZoomActive ? 'scale(2.15)' : 'scale(1)',
              }}
            >
              <ProductVisual
                visualKey={activeVisualKey}
                alt={product.name[lang]}
              />
            </div>

            {pricing.hasActiveOffer && !isZoomActive && (
              <span className="absolute top-3 start-3 px-2.5 py-1 rounded bg-[#D66C9D] text-white text-xs font-bold z-10 pointer-events-none">
                {lang === 'ar'
                  ? `خصم حصري ${pricing.discountPercent}%`
                  : `Save ${pricing.discountPercent}%`}
              </span>
            )}

            {/* Contained Active Zoom Coordinate Readout (Inside Image Frame Only) */}
            {isZoomActive && (
              <div
                data-testid="pdp-zoom-indicator"
                className="absolute bottom-3 start-3 px-2.5 py-1 rounded bg-[#111318]/90 text-white text-[11px] font-mono-num font-bold flex items-center gap-1.5 z-20 pointer-events-none"
              >
                <span className="text-[#EF875D]">2.15× ZOOM</span>
                <span>·</span>
                <span>
                  {Math.round(zoomCoords.x)}% , {Math.round(zoomCoords.y)}%
                </span>
              </div>
            )}

            {/* Accessible Zoom Toggle Control (Keyboard & Touch Support) */}
            <button
              type="button"
              data-testid="pdp-zoom-toggle-btn"
              aria-pressed={isZoomActive}
              aria-label={
                isZoomActive
                  ? lang === 'ar'
                    ? 'إلغاء تكبير الصورة'
                    : 'Reset image zoom'
                  : lang === 'ar'
                  ? 'تكبير صورة المنتج'
                  : 'Magnify product image'
              }
              onClick={(e) => {
                e.stopPropagation();
                setIsZoomActive((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#111318]/85 hover:bg-[#8E4DEB] text-white text-[11px] font-semibold absolute bottom-3 end-3 z-20 transition-colors cursor-pointer"
            >
              {isZoomActive ? (
                <>
                  <ZoomOut className="w-3.5 h-3.5 text-[#EF875D]" />
                  <span>{lang === 'ar' ? 'إغلاق التكبير' : 'Reset Zoom'}</span>
                </>
              ) : (
                <>
                  <ZoomIn className="w-3.5 h-3.5 text-[#EF875D]" />
                  <span>
                    {lang === 'ar'
                      ? 'مرر أو اضغط للتكبير'
                      : 'Hover or click to zoom'}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Image Thumbnails (Up to 5 Gallery Angles) */}
          <div className="space-y-2">
            <div className="grid grid-cols-5 gap-2 sm:gap-2.5">
              {galleryKeys.map((vKey, idx) => {
                const isSelected = safeSelectedIdx === idx;
                return (
                  <button
                    key={`${vKey}-${idx}`}
                    type="button"
                    data-testid={`pdp-thumbnail-${idx}`}
                    onClick={() => setSelectedImageIdx(idx)}
                    aria-label={
                      lang === 'ar'
                        ? `صورة المنتج ${idx + 1}`
                        : `Product Angle ${idx + 1}`
                    }
                    className={`w-full aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#8E4DEB] ring-2 ring-[#8E4DEB]/20'
                        : 'border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <ProductVisual
                      visualKey={vKey}
                      alt={`${product.name[lang]} thumbnail ${idx + 1}`}
                    />
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-0.5">
              <span>
                {lang === 'ar'
                  ? `زاوية العرض (${safeSelectedIdx + 1}/${galleryKeys.length})`
                  : `Studio Gallery Angle (${safeSelectedIdx + 1}/${galleryKeys.length})`}
              </span>
              <span className="font-mono-num text-[11px] text-[#8E4DEB] font-bold">
                {safeSelectedIdx + 1} / {galleryKeys.length}
              </span>
            </div>
          </div>
        </div>

        {/* Contiguous Purchase / Request & Specification Module (7 Columns) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Unboxed Metadata Header: Brand · SKU · Condition · Availability */}
          <div className="flex items-center flex-wrap gap-2 text-xs text-slate-500">
            <span className="font-bold text-[#8E4DEB] uppercase tracking-wider">
              {brand?.name ?? 'PIXEL STORE'}
            </span>
            <span>·</span>
            <span className="font-mono-num text-slate-500" dir="ltr">
              SKU: {product.sku}
            </span>
            <span>·</span>
            <span
              className={`font-bold ${
                product.condition === 'NEW'
                  ? 'text-[#111318]'
                  : 'text-[#D96B38]'
              }`}
            >
              {product.condition === 'NEW'
                ? lang === 'ar'
                  ? 'الحالة: جديد (NEW)'
                  : 'Condition: NEW'
                : lang === 'ar'
                ? 'الحالة: مستعمل نظيف (USED)'
                : 'Condition: USED'}
            </span>
            <span>·</span>
            <span
              className={`font-bold ${
                (activeVariant?.stockStatus ?? product.availability) === 'IN_STOCK'
                  ? 'text-emerald-700'
                  : (activeVariant?.stockStatus ?? product.availability) === 'ON_REQUEST'
                  ? 'text-amber-700'
                  : 'text-rose-600'
              }`}
            >
              {variantFamily && !activeVariant
                ? lang === 'ar' ? 'اختر الخيار' : 'Select an option'
                : (activeVariant?.stockStatus ?? product.availability) === 'IN_STOCK'
                ? lang === 'ar'
                  ? 'متوفر في الصالة'
                  : 'In Stock'
                : (activeVariant?.stockStatus ?? product.availability) === 'ON_REQUEST'
                ? lang === 'ar'
                  ? 'متوفر حسب الطلب'
                  : 'Available On Request'
                : lang === 'ar'
                ? 'غير متوفر حالياً'
                : 'Out of Stock'}
            </span>
          </div>

          {/* Product Title */}
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#111318] leading-snug break-words">
            {product.name[lang]}
          </h1>

          {variantFamily && (
            <fieldset className="space-y-2 rounded-xl border border-slate-200 bg-[#F8F7FA] p-3.5" aria-label={product.variantSelection?.axisName ?? (lang === 'ar' ? 'خيارات المنتج' : 'Product options')}>
              <legend className="px-1 text-xs font-bold text-[#111318]">
                {product.variantSelection?.axisName || (lang === 'ar' ? 'خيارات المنتج' : 'Product options')}
              </legend>
              {variantItems.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {variantItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={activeVariant?.id === item.id}
                      onClick={() => { setSelectedVariantId(item.id); setSelectedImageIdx(0); }}
                      className={`min-h-11 max-w-full rounded-lg border px-3 py-2 text-start text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8E4DEB] ${activeVariant?.id === item.id ? 'border-[#8E4DEB] bg-[#8E4DEB]/10 text-[#111318]' : 'border-slate-300 bg-white text-slate-700 hover:border-[#8E4DEB]'} `}
                    >
                      <span className="break-words">{item.value}</span>
                      {!isRequestableVariant(item) && <span className="ms-2 text-rose-600">{lang === 'ar' ? 'غير متوفر' : 'Unavailable'}</span>}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-rose-700" role="status">
                  {lang === 'ar' ? 'خيارات هذا المنتج غير متاحة حالياً. يرجى المحاولة لاحقاً.' : 'Product options are unavailable right now. Please try again later.'}
                </p>
              )}
            </fieldset>
          )}

          {/* Active Offer Banner & Countdown if Applicable */}
          {pricing.hasActiveOffer && pricing.activeOffer && (
            <div className="p-3.5 rounded-xl bg-[#111318] text-white flex flex-wrap items-center justify-between gap-3 border border-[#D66C9D]/40">
              <div>
                <div className="text-xs font-bold text-[#EF875D]">
                  {pricing.activeOffer.title[lang]}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  {lang === 'ar'
                    ? 'ينتهي السعر المخفض ويعود للسعر الأساسي عند انتهاء الوقت:'
                    : 'Special offer price reverts to base USD price when countdown ends:'}
                </div>
              </div>
              <CountdownBadge
                endTimeIso={pricing.activeOffer.endTime}
                nowMs={nowMs}
                lang={lang}
                variant="prominent"
              />
            </div>
          )}

          {/* Dual Pricing Box (USD Primary + Converted SYP) */}
          <div className="p-4 rounded-xl bg-[#F4F3F7] border border-slate-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-500 mb-1">
                {lang === 'ar'
                  ? 'السعر النهائي (دولار أمريكي / ليرة سورية):'
                  : 'Price (USD Base & Converted SYP):'}
              </div>
              <div className="flex items-baseline gap-2.5" dir="ltr">
                <span className="font-mono-num text-2xl sm:text-3xl font-extrabold text-[#111318]">
                  {variantFamily ? (activeVariant ? formatUsd(activeVariant.priceUsdCents / 100) : (lang === 'ar' ? 'اختر الخيار' : 'Select an option')) : formatUsd(pricing.effectiveUsd)}
                </span>
                {!variantFamily && pricing.hasActiveOffer && (
                  <span className="font-mono-num text-sm text-slate-400 line-through">
                    {formatUsd(pricing.originalUsd)}
                  </span>
                )}
              </div>
              <div className="font-mono-num text-sm font-bold text-[#8E4DEB] mt-1">
                {variantFamily ? (activeVariant ? formatSyp(convertUsdToSyp(activeVariant.priceUsdCents / 100, usdToSypRate), lang, usdToSypRate) : '') : formatSyp(pricing.effectiveSyp, lang, usdToSypRate)}
              </div>
            </div>

            {/* Primary Request Now CTA */}
            <div className="flex flex-col sm:items-end gap-1.5">
              <button
                type="button"
                disabled={!canRequest}
                onClick={() => onRequestProduct(product, activeVariant?.id)}
                className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all shadow-sm ${
                  !canRequest
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-[#8E4DEB] hover:bg-[#7A38D8] text-white active:scale-[0.99]'
                }`}
              >
                <MessageCircle className="w-4 h-4" />
                <span>
                  {variantFamily && !activeVariant
                    ? (lang === 'ar' ? 'اختر الخيار أولاً' : 'Select an option first')
                    : variantFamily && !canRequest
                      ? (lang === 'ar' ? 'الخيار غير متوفر' : 'Option unavailable')
                      : (lang === 'ar' ? 'اطلب الآن (Request Now)' : 'Request Now')}
                </span>
              </button>
              <span
                data-testid="pdp-request-helper-note"
                className="text-[11px] text-slate-500"
              >
                {lang === 'ar'
                  ? 'أرسل طلبك وسيتواصل معك المتجر عبر واتساب.'
                  : 'Submit your request and the store will contact you via WhatsApp.'}
              </span>
            </div>
          </div>

          {/* Concise Description */}
          <p className="text-sm text-slate-700 leading-relaxed">
            {product.description[lang]}
          </p>

          {/* Lightweight 4-Field Laptop Specifications */}
          {product.laptopSpecs && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold text-[#111318] uppercase tracking-wider">
                {lang === 'ar'
                  ? 'المواصفات الأساسية للابتوب'
                  : 'Key Laptop Specifications'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-lg bg-[#F8F7FA] border border-slate-200/80 flex items-start gap-2.5">
                  <Cpu className="w-4 h-4 text-[#8E4DEB] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[11px] text-slate-500">
                      {lang === 'ar' ? 'المعالج (Processor)' : 'Processor'}
                    </div>
                    <div
                      className="text-xs font-bold text-[#111318] mt-0.5"
                      dir="ltr"
                    >
                      {product.laptopSpecs.processor}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-[#F8F7FA] border border-slate-200/80 flex items-start gap-2.5">
                  <MemoryStick className="w-4 h-4 text-[#D66C9D] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[11px] text-slate-500">
                      {lang === 'ar'
                        ? 'الذاكرة العشوائية (Memory)'
                        : 'Memory (RAM)'}
                    </div>
                    <div
                      className="text-xs font-bold text-[#111318] mt-0.5"
                      dir="ltr"
                    >
                      {product.laptopSpecs.memory}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-[#F8F7FA] border border-slate-200/80 flex items-start gap-2.5">
                  <HardDrive className="w-4 h-4 text-[#EF875D] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[11px] text-slate-500">
                      {lang === 'ar' ? 'التخزين (Storage)' : 'Storage'}
                    </div>
                    <div
                      className="text-xs font-bold text-[#111318] mt-0.5"
                      dir="ltr"
                    >
                      {product.laptopSpecs.storage}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-[#F8F7FA] border border-slate-200/80 flex items-start gap-2.5">
                  <Monitor className="w-4 h-4 text-[#8E4DEB] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[11px] text-slate-500">
                      {lang === 'ar' ? 'الشاشة (Display)' : 'Display'}
                    </div>
                    <div
                      className="text-xs font-bold text-[#111318] mt-0.5"
                      dir="ltr"
                    >
                      {product.laptopSpecs.display}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Structured attributes and legacy specifications share the established table. */}
          {specificationRows(product.attributes, product.specs, lang).length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-bold text-[#111318] uppercase tracking-wider">
                {lang === 'ar' ? 'تفاصيل إضافية' : 'Technical Specifications'}
              </h2>
              <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                {specificationRows(product.attributes, product.specs, lang).map((sp) => (
                  <div
                    key={sp.key}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-4 text-xs bg-white"
                  >
                    <span className="min-w-0 flex-[2] break-words font-medium text-slate-500">
                      {sp.label}
                    </span>
                    <span className="min-w-0 flex-[3] break-words font-bold text-[#111318] text-end">
                      {sp.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Applicable Use-Case Tags */}
          {productUseCases.length > 0 && (
            <div className="pt-2 flex items-center flex-wrap gap-2">
              <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#8E4DEB]" />
                <span>
                  {lang === 'ar' ? 'مناسب لـ:' : 'Recommended Use Cases:'}
                </span>
              </span>
              {productUseCases.map((uc) => (
                <button
                  key={uc.id}
                  type="button"
                  onClick={() =>
                    onNavigate(
                      'category',
                      product.categoryId,
                      product.subcategoryId ?? 'ALL',
                      uc.id
                    )
                  }
                  className="text-xs font-bold text-[#8E4DEB] hover:underline"
                >
                  {uc.name[lang]}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Related Products Section */}
      {relatedProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[#111318]">
            {lang === 'ar' ? 'منتجات مشابهة قد تهمك' : 'Related Products'}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3.5">
            {relatedProducts.map((rp) => (
              <ProductCard
                key={rp.id}
                product={rp}
                brands={brands}
                offers={offers}
                usdToSypRate={usdToSypRate}
                nowMs={nowMs}
                lang={lang}
                themeId={themeId}
                onSelectProduct={onSelectProduct}
                onRequestProduct={onRequestProduct}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
