import MapView from '@arcgis/core/views/MapView';
// geom-utils.ts
import Point from "@arcgis/core/geometry/Point";
import Polyline from "@arcgis/core/geometry/Polyline";
import Polygon from "@arcgis/core/geometry/Polygon";
import Graphic from "@arcgis/core/Graphic";
import * as projection from "@arcgis/core/geometry/projection";
import SpatialReference from "@arcgis/core/geometry/SpatialReference";
import Geometry from "@arcgis/core/geometry/Geometry";
import Multipoint from "@arcgis/core/geometry/Multipoint";
import Extent from "@arcgis/core/geometry/Extent";
import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer";
import * as geometryEngine from "@arcgis/core/geometry/geometryEngine";

export class GeomUtils {

  /** =========================
   * 自动识别类型生成 ArcGIS Geometry
   * 支持：Point, Polyline, Polygon / MultiPolygon
   * ========================= */
  static toGeometryAuto(geom: any): __esri.Geometry {
    if (!geom) throw new Error("Invalid geometry data");

    // Point
    if (geom.x !== undefined && geom.y !== undefined) {
      return new Point(geom);
    }

    // Polyline: [[x,y],[x,y],...]
    if (Array.isArray(geom) && Array.isArray(geom[0]) && typeof geom[0][0] === "number") {
      return new Polyline({ paths: [geom] });
    }

    // Polygon / MultiPolygon: [[[ {x,y}, ... ]], ...]
    if (Array.isArray(geom) && Array.isArray(geom[0])) {
      return this.toPolygon(geom);
    }

    throw new Error("Cannot auto-detect geometry type");
  }

  /** 手动指定类型生成 Geometry */
  static toGeometry(type: 'point' | 'polyline' | 'polygon', geom: any): __esri.Geometry {
    if (!geom) throw new Error("Invalid geometry data");

    if (type === 'point') return new Point(geom);
    if (type === 'polyline') return new Polyline({ paths: geom });
    if (type === 'polygon') return this.toPolygon(geom);

    throw new Error(`Unsupported geometry type: ${type}`);
  }

  /** 将任意单面或多面 Polygon 数据转换为 ArcGIS Polygon */
  static toPolygon(outline: any): Polygon {
    if (!outline) throw new Error("Invalid outline");

    const rings: number[][][] = [];

    const extractRings = (part: any) => {
      if (Array.isArray(part)) {
        if (part.length && part[0]?.x !== undefined) {
          rings.push(part.map((p: any) => [p.x, p.y]));
        } else {
          part.forEach(extractRings);
        }
      }
    };

    extractRings(outline);

    return new Polygon({ rings });
  }

  /** MySQL 8.x SRID=4326 (lat lon) */
  static toMysql(geometry: __esri.Geometry): string {
    if (!geometry) throw new Error("Invalid geometry");

    switch (geometry.type) {
      case "point": {
        const p = geometry as __esri.Point;
        return `POINT(${p.y} ${p.x})`; // 注意反转：y=lat, x=lon
      }
      case "polyline": {
        const line = geometry as __esri.Polyline;
        const pathsStr = line.paths
          .map(path => path.map(([x, y]) => `${y} ${x}`).join(", ")) // 反转
          .join("),(");
        return `LINESTRING(${pathsStr})`;
      }
      case "polygon": {
        const poly = geometry as __esri.Polygon;
        const formatRing = (ring: number[][]) => ring.map(([x, y]) => `${y} ${x}`).join(", "); // 反转
        if (poly.rings.length === 1) return `POLYGON((${formatRing(poly.rings[0])}))`;
        const multi = poly.rings.map(ring => `((${formatRing(ring)}))`).join(", ");
        return `MULTIPOLYGON(${multi})`;
      }
      default:
        throw new Error(`Unsupported geometry type: ${geometry.type}`);
    }
  }

  /** MariaDB 或 SRID=0 (lon lat) */
  static toMariaDB(geometry: __esri.Geometry): string {
    if (!geometry) throw new Error("Invalid geometry");

    switch (geometry.type) {
      case "point": {
        const p = geometry as __esri.Point;
        return `POINT(${p.x} ${p.y})`; // 原顺序
      }
      case "polyline": {
        const line = geometry as __esri.Polyline;
        const pathsStr = line.paths
          .map(path => path.map(([x, y]) => `${x} ${y}`).join(", "))
          .join("),(");
        return `LINESTRING(${pathsStr})`;
      }
      case "polygon": {
        const poly = geometry as __esri.Polygon;
        const formatRing = (ring: number[][]) => ring.map(([x, y]) => `${x} ${y}`).join(", ");
        if (poly.rings.length === 1) return `POLYGON((${formatRing(poly.rings[0])}))`;
        const multi = poly.rings.map(ring => `((${formatRing(ring)}))`).join(", ");
        return `MULTIPOLYGON(${multi})`;
      }
      default:
        throw new Error(`Unsupported geometry type: ${geometry.type}`);
    }
  }

  static wktToArcGISGeometry(wkt: string): Geometry | Geometry[] | null {
    if (!wkt) return null;
    const spatialReference = { wkid: 4326 };
    wkt = wkt.trim();

    // ==== POINT ====
    if (wkt.startsWith("POINT")) {
      const coords = GeomUtils.extractCoords(wkt);
      return new Point({
        x: coords[0][0],
        y: coords[0][1],
        spatialReference
      });
    }

    // ==== MULTIPOINT ====
    if (wkt.startsWith("MULTIPOINT")) {
      const coords = GeomUtils.extractCoords(wkt);
      return new Multipoint({
        points: coords,
        spatialReference
      });
    }

    // ==== LINESTRING ====
    if (wkt.startsWith("LINESTRING")) {
      const coords = GeomUtils.extractCoords(wkt);
      return new Polyline({
        paths: [coords],
        spatialReference
      });
    }

    // ==== MULTILINESTRING ====
    // if (wkt.startsWith("MULTILINESTRING")) {
    //   const lines = GeomUtils.extractMultiGroup(wkt);
    //   const paths = lines.map(GeomUtils.extractCoords);
    //   return new Polyline({
    //     paths: paths.flat(),
    //     spatialReference
    //   });
    // }

    // ==== POLYGON ====
    if (wkt.startsWith("POLYGON")) {
      const rings = GeomUtils.extractMultiRing(wkt);
      return new Polygon({
        rings,
        spatialReference
      });
    }

    // ==== MULTIPOLYGON ====
    if (wkt.startsWith("MULTIPOLYGON")) {
      const polygons: Polygon[] = [];
      const groups = GeomUtils.extractMultiGroup(wkt);
      for (const g of groups) {
        const rings = GeomUtils.extractMultiRing(`POLYGON${g}`);
        polygons.push(new Polygon({ rings, spatialReference }));
      }
      return polygons; // 返回 Polygon[]
    }

    return null;
  }

  /**
 * 提取坐标数组 [[x,y], [x,y], ...]
 */
  private static extractCoords(text: string): number[][] {
    const nums = text.match(/[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/g);
    if (!nums) return [];
    const coords: number[][] = [];
    for (let i = 0; i < nums.length; i += 2) {
      coords.push([parseFloat(nums[i]), parseFloat(nums[i + 1])]);
    }
    return coords;
  }

  /**
   * 提取多组括号，如 MULTILINESTRING / MULTIPOLYGON
   */
  private static extractMultiGroup(wkt: string): string[] {
    const matches = wkt.match(/\(\(.*?\)\)/g);
    return matches || [];
  }

  /**
   * 提取 Polygon 多环（外环 + 内环）
   */
  private static extractMultiRing(wkt: string): number[][][] {
    const text = wkt
      .replace(/^POLYGON\s*/i, "")
      .replace(/^\(\(/, "")
      .replace(/\)\)$/, "");
    const ringTexts = text.split("),(");
    return ringTexts.map(r => GeomUtils.extractCoords(r));
  }

  static async convertToWGS84(geometry: __esri.Geometry): Promise<__esri.Geometry> {
    // 确保投影模块已加载
    if (!projection.isLoaded()) {
      await projection.load();
    }
    return projection.project(geometry as Point | Polyline | Polygon, SpatialReference.WGS84) as __esri.Geometry;
  }

  static isWebMercator(geometry: __esri.Geometry) {
    return geometry.spatialReference?.isWebMercator ?? false;
  }

  static getGraphicsExtent(layer: __esri.GraphicsLayer): __esri.Extent | nullish {
    if (!layer || layer.graphics.length === 0) return null;

    let extent = layer.graphics.getItemAt(0)?.geometry?.extent;
    layer.graphics.forEach(g => {
      if (g.geometry && g.geometry.extent) {
        extent = extent?.union(g.geometry.extent);
      }
    });

    return extent;
  }


  public static getFeatureCenter(geo: Geometry): Point | nullish {
    if (geo.type == 'point') {
      return geo as Point;
    } else if (geo.type == 'polygon') {
      return (<Polygon>geo).centroid
    }
    return null;
  }

  // ==========================
  //    WKT → XY / Geometry
  // ==========================
  static wktToXYObjects(wkt: string): any {
    if (!wkt) return null;

    wkt = wkt.trim().toUpperCase();

    // ---- POINT(x y) ----
    if (wkt.startsWith("POINT")) {
      const body = wkt.replace(/^POINT\s*\(/, "").replace(/\)\s*$/, "");
      const [x, y] = body.trim().split(/\s+/).map(Number);
      return { x, y };
    }

    // ---- LINESTRING(x y, x y) ----
    if (wkt.startsWith("LINESTRING")) {
      const body = wkt.replace(/^LINESTRING\s*\(/, "").replace(/\)\s*$/, "");
      return body.split(",").map(pt => {
        const [x, y] = pt.trim().split(/\s+/).map(Number);
        return { x, y };
      });
    }

    // ---- POLYGON((x y, x y),(ring2)) ----
    if (wkt.startsWith("POLYGON")) {
      let body = wkt.replace(/^POLYGON\s*\(\(/, "").replace(/\)\)\s*$/, "");
      const ringsText = body.split("),(");

      return ringsText.map(ringText =>
        ringText.split(",").map(pt => {
          const [x, y] = pt.trim().split(/\s+/).map(Number);
          return { x, y };
        })
      );
    }

    // ---- MULTIPOLYGON(((...)),((...))) ----
    if (wkt.startsWith("MULTIPOLYGON")) {
      // 去掉 MULTIPOLYGON 和最外层括号
      let body = wkt.replace(/^MULTIPOLYGON\s*\(\(/i, "").replace(/\)\)$/i, "");

      // 拆 polygon
      const polygonsText = body.split(")),((");

      return polygonsText.map(polyText => {
        // 每个 polygon 可能有多个 ring
        const ringsText = polyText.split("),(");
        return ringsText.map(ring => {
          return ring.split(",").map(pt => {
            const [xStr, yStr] = pt.trim().split(/\s+/);
            const x = xStr === undefined || xStr.toUpperCase() === "NULL" ? null : Number(xStr);
            const y = yStr === undefined || yStr.toUpperCase() === "NULL" ? null : Number(yStr);
            return { x, y };
          });
        });
      });
    }

    console.error("Unsupported WKT:", wkt);
    return null;
  }


  // ==========================
  //  GeoJSON → XY / Geometry
  // ==========================
  static geoJSONToXY(obj: any): any {
    if (typeof obj === "string") obj = JSON.parse(obj);
    const convert = (coords: any): any =>
      typeof coords[0] === "number"
        ? { x: coords[0], y: coords[1] }
        : coords.map(convert);

    return convert(obj.coordinates);
  }

  static geoJSONToGeometry(obj: any): __esri.Geometry {
    if (typeof obj === "string") obj = JSON.parse(obj);

    const xy = this.geoJSONToXY(obj);

    switch (obj.type) {
      case "Point":
        return new Point(xy);

      case "LineString":
        return new Polyline({
          paths: [xy.map((p: any) => [p.x, p.y])]
        });

      case "Polygon":
        return new Polygon({
          rings: xy.map((r: any) => r.map((p: any) => [p.x, p.y]))
        });

      case "MultiPolygon":
        const rings = xy.flat().map((r: any) => r.map((p: any) => [p.x, p.y]));
        return new Polygon({ rings });

      default:
        throw new Error("Unsupported GeoJSON type: " + obj.type);
    }
  }


  // ==========================
  //  ArcGIS Geometry → XY
  // ==========================
  static geometryToXY(geom: __esri.Geometry): any {
    switch (geom.type) {
      case "point":
        const p = geom as __esri.Point;
        return { x: p.x, y: p.y };

      case "polyline":
        const line = geom as __esri.Polyline;
        return line.paths.map(path =>
          path.map(([x, y]) => ({ x, y }))
        );

      case "polygon":
        const poly = geom as __esri.Polygon;
        return poly.rings.map(ring =>
          ring.map(([x, y]) => ({ x, y }))
        );

      default:
        throw new Error("Unsupported geometry type: " + geom.type);
    }
  }


  static wktToArcgisRings(wkt: string): any[] {
    const upperWkt = wkt.toUpperCase().trim();
    let cleanedWkt = '';
    const arcgisRings: any[] = [];

    if (upperWkt.startsWith('MULTIPOLYGON')) {
      // 移除 MULTIPOLYGON 和最外层 (((...)))
      cleanedWkt = upperWkt.substring('MULTIPOLYGON'.length).trim();
      // 移除最外层的 ( 和 )
      if (cleanedWkt.startsWith('(') && cleanedWkt.endsWith(')')) {
        cleanedWkt = cleanedWkt.substring(1, cleanedWkt.length - 1).trim();
      }

      // 分割不同的 Polygon 几何体，得到: (ring1), (ring2)
      const polygonSegments = cleanedWkt.split(/,\s*\(\(/);

      polygonSegments.forEach((segment) => {
        // 移除 Ring 外部的多余括号: (ring) -> ring
        let ringData = segment.trim();
        if (ringData.startsWith('(') && ringData.endsWith(')')) {
          ringData = ringData.substring(1, ringData.length - 1).trim();
        }
        if (ringData.startsWith('(') && ringData.endsWith(')')) {
          ringData = ringData.substring(1, ringData.length - 1).trim();
        }

        // 处理坐标点
        const points = ringData.split(',');
        const ring = points.map(pointStr => {
          const coords = pointStr.trim().split(/\s+/).map(Number);
          return { x: coords[0], y: coords[1] };
        });

        if (ring.length > 0) {
          // 对于 MULTIPOLYGON，每个段（segment）通常代表一个独立的 Ring
          arcgisRings.push(ring);
        }
      });

    } else if (upperWkt.startsWith('POLYGON')) {
      // 移除 POLYGON 和最外层 ((...))
      cleanedWkt = upperWkt.substring('POLYGON'.length).trim();
      // 移除最外层的 ( 和 )
      if (cleanedWkt.startsWith('(') && cleanedWkt.endsWith(')')) {
        cleanedWkt = cleanedWkt.substring(1, cleanedWkt.length - 1).trim();
      }

      // 分割 Ring (外环/内环)
      // 格式: (ring1), (ring2), ...
      const ringSegments = cleanedWkt.split('),');

      ringSegments.forEach((segment) => {
        // 移除可能剩余的 ( 和 )
        let ringData = segment.trim().replace(/^\(/, '').replace(/\)$/, '').trim();

        // 处理坐标点
        const points = ringData.split(',');
        const ring = points.map(pointStr => {
          const coords = pointStr.trim().split(/\s+/).map(Number);
          return { x: coords[0], y: coords[1] };
        });

        if (ring.length > 0) {
          // 对于 POLYGON，所有 Ring 组合成一个 Polygon 几何体
          arcgisRings.push(ring);
        }
      });

    } else {
      throw new Error("Input is not a recognized POLYGON or MULTIPOLYGON WKT string.");
    }

    return arcgisRings;
  }

  static isInside(innerGeometry: __esri.GeometryUnion, outerGeometry: __esri.GeometryUnion) {
    return geometryEngine.within(innerGeometry, outerGeometry)
  }


  static applyAdminBoundary(view: __esri.MapView, adminPolygon: Polygon, options = {
    maskColor: [255, 255, 255, 1], // 默认纯白遮罩
    outlineColor: [0, 122, 255, 0.8], // 默认蓝色边框
    outlineWidth: 2
  }) {
    // --- 1. 物理约束 ---
    view.constraints = {
      geometry: adminPolygon.extent?.expand(1), // 限制拖拽
      minScale: 200000,
      rotationEnabled: false
    };

    // --- 2. 准备遮罩图层 ---
    // 先查找是否已有遮罩层，没有则创建
    let maskLayer = view.map?.findLayerById("admin-mask-layer") as GraphicsLayer;
    if (!maskLayer) {
      maskLayer = new GraphicsLayer({ id: "admin-mask-layer", listMode: "hide" });
      view.map?.add(maskLayer);
    }
    maskLayer.removeAll();

    // --- 3. 计算并添加遮罩 (视觉补丁) ---
    const world = view.spatialReference.isWebMercator
      ? new Extent({ xmin: -20037508, ymin: -20037508, xmax: 20037508, ymax: 20037508, spatialReference: { wkid: 102100 } })
      : new Extent({ xmin: -180, ymin: -90, xmax: 180, ymax: 90, spatialReference: { wkid: 4326 } });

    const worldPoly = Polygon.fromExtent(world);
    // 使用最新的 Operator 替代已弃用的 geometryEngine.difference
    const maskGeom = geometryEngine.difference(worldPoly, adminPolygon);

    const maskGraphic = new Graphic({
      geometry: maskGeom as Polygon,
      symbol: {
        type: "simple-fill",
        color: options.maskColor,
        outline: null
      } as any
    });

    // --- 4. 添加行政区边框 (更美观) ---
    const outlineGraphic = new Graphic({
      geometry: adminPolygon,
      symbol: {
        type: "simple-line",
        color: options.outlineColor,
        width: options.outlineWidth,
        style: "solid"
      } as any
    });

    maskLayer.addMany([maskGraphic, outlineGraphic]);

    // --- 5. 置顶遮罩层 ---
    view.map?.reorder(maskLayer, view.map.layers.length - 1);

    // --- 6. 视角跳转 ---
    view.goTo(adminPolygon.extent);
  }

  static gotoPoint(view: MapView, point: Point, scale: number) {
    view.goTo({
      target: point,
      scale: scale
    }, {
      duration: 1000,    // 1秒动画
      easing: "ease-in-out"
    })
  }

}
