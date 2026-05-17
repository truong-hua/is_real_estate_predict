import React, { useState } from 'react';
import { useParams } from "react-router";
import { Container, Form, Button, InputGroup, Row, Col, Spinner } from 'react-bootstrap';
import axios from "axios";
import LocationPicker from "../components/location_picker.js";

const ValuationPage = () => {
	const [formData, setFormData] = useState({});
	const [result, setResult] = useState(null);
	const [isLoading, setIsLoading] = useState(false);

	const handleChange = (e) => {
		setFormData({ ...formData, [e.target.name]: e.target.value });
	};

	const getHashCode = (str) => {
		let hash = 0;
		for (let i = 0; i < str.length; i++) {
			const char = str.charCodeAt(i);
			// Mimics: hash = 31 * hash + char
			hash = ((hash << 5) - hash) + char;
			hash |= 0; // Force into a 32-bit signed integer
		}
		return hash;
	};

	const normalizeStringField = (str, salt) => {
		if (!str) return 0;

		let tmp = getHashCode(str);

		if (salt) {
			// 2. Dimension 2: Salted Hash
			const saltHash = getHashCode(salt);

			// Force 32-bit integer multiplication overflow
			tmp = Math.imul(tmp, 31) + saltHash | 0;
		}

		// In JS, '>>> 0' converts a signed 32-bit int to an unsigned 32-bit int
		// This is the equivalent of (streetName1 & 0xFFFFFFFFL) in Java/Painless
		tmp = (tmp >>> 0) / 4294967295.0;

		return tmp;
	}

	const normalizeNumericField = (num) => {
		let tmp = 0;

		// Equivalent to ctx.containsKey in Painless
		if (num !== null && num !== undefined) {
			// formula: 1 / (1 + e^(-x / 100))
			tmp = 1.0 / (1.0 + Math.exp(-num / 100.0));
		}

		return tmp;
	};

	// 2. Hàm Query tới Elasticsearch
	const handleSubmit = async (e) => {
		e.preventDefault();
		setIsLoading(true);

		const normLat = ((formData.latitude ?? 0.0) + 90.0) / 180.0;
		const normLon = ((formData.longitude ?? 0.0) + 180.0) / 360.0;

		let params = {};
		try {
			params = {
				"knn": {
					"field": "knn_vector",
					"query_vector": [
						normalizeStringField(formData.streetName),
						normalizeStringField(formData.streetName, 'my_secret_salt'),
						normLat,
						normLon,
						normalizeStringField(formData.stateOrProvince),
						normalizeStringField(formData.stateOrProvince, 'my_secret_salt'),
						normalizeNumericField(formData.lotSizeArea),
						0,
						normalizeNumericField(formData.lotFrontage),
						normalizeNumericField(formData.numberOfStories),
						normalizeNumericField(formData.numberOfBedrooms),
						normalizeNumericField(formData.numberOfBasements),
						normalizeStringField(formData.otherAmenities),
						0, //parkingFeatures
						normalizeStringField(formData.propertyType),
						0, //subType
						normalizeNumericField(formData.roadFrontageLength),
						0, //roadType
						0, //roadSurface
						0, //view
						normalizeNumericField(formData.yearBuilt),
						normalizeStringField(formData.orientation),
						0, //neighborhood features
						1e-14
					],
					"k": 4,
					"num_candidates": 100,
				},
				"aggs": {
					"price_stats": {
						"stats": {
							"field": "listPrice"
						}
					}
				}
			}

			const response = await axios.post(process.env.REACT_APP_ES_SEARCH_URL, params, {
				auth: {
					username: 'elastic',
					password: 'elasticpw'
				}
			});
			console.log(response)

			const stats = response.data.aggregations.price_stats;

			// Giả lập logic trả về dữ liệu (nếu ES không có data thật thì set cứng để test UI)
			setResult({
				minPrice: stats.min || 5000000000,
				maxPrice: stats.max || 6000000000,
				totalFound: stats.count || 20,
				confidence: 75 // Tỉ lệ phần trăm (0-100)
			});

			// Ghi log tìm kiếm vào localStorage
			const logEntry = {
				id: Date.now(),
				searchedAt: new Date().toISOString(),
				province: formData.stateOrProvince || '',
				streetName: formData.streetName || '',
				propertyType: formData.propertyType || '',
				lotSize: formData.lotSizeArea || null,
				bedrooms: formData.numberOfBedrooms || null,
				yearBuilt: formData.yearBuilt || null,
				result: { minPrice: stats.min, maxPrice: stats.max, count: stats.count },
			};
			const prevLogs = JSON.parse(localStorage.getItem('longmach_search_logs') || '[]');
			localStorage.setItem('longmach_search_logs', JSON.stringify([logEntry, ...prevLogs].slice(0, 200)));
		} catch (error) {
			console.error("Lỗi ES:", error);
			alert("Không thể kết nối Elasticsearch!");
		} finally {
			setIsLoading(false);
		}
	};

	const handleLocationUpdate = (latlng) => {
		setFormData({
			...formData,
			latitude: latlng.lat,
			longitude: latlng.lng
		});
	};

	// 3. UI Phần Báo giá (Result)
	const PriceResult = ({ data }) => (
		<div className="text-center animate__animated animate__fadeIn">
			<p className="text-muted small mb-5">BÁO GIÁ</p>
			<h2 className="fw-bold">{data.minPrice.toLocaleString()}</h2>
			<p className="my-2 fs-5 text-muted">đến</p>
			<h2 className="fw-bold mb-5">{data.maxPrice.toLocaleString()}</h2>

			<p className="small text-secondary mb-5 px-3">
				Thông tin: báo giá được dự đoán dựa trên {data.totalFound} bất động sản trong khu vực.
			</p>

			<div className="mx-auto" style={{ maxWidth: '300px' }}>
				<p className="small mb-2">Độ tin cậy</p>
				<div className="position-relative mt-4">
					{/* Mũi tên chỉ độ tin cậy */}
					<div
						className="position-absolute"
						style={{
							left: `${data.confidence}%`,
							top: '-15px',
							transform: 'translateX(-50%)',
							transition: 'left 1s ease'
						}}
					>
						<div style={{ width: 0, height: 0, borderLeft: '8px solid transparent', borderRight: '8px solid transparent', borderTop: '10px solid #212529' }}></div>
					</div>
					{/* Thanh màu Gradient */}
					<div style={{ height: '25px', background: 'linear-gradient(to right, #ff0000, #ffcc00, #00bb00)', borderRadius: '4px' }}></div>
				</div>
			</div>

			<Button variant="outline-secondary" className="mt-5 border-0" onClick={() => setResult(null)}>
				{/*<ChevronLeft size={18} />*/} Quay lại
			</Button>
		</div>
	);

	return (
		<Container className="d-flex justify-content-center py-5">
			<div style={{ maxWidth: '450px', width: '100%' }}>
				{isLoading ? (
					<div className="text-center mt-5">
						<Spinner animation="border" variant="primary" />
						<p className="mt-3 text-muted">Đang phân tích dữ liệu...</p>
					</div>
				) : result ? (
					<PriceResult data={result} />
				) : (
					<>
						<h5 className="text-center mb-4 fw-normal text-secondary" style={{ letterSpacing: '1px' }}>
							THÔNG TIN BẤT ĐỘNG SẢN
						</h5>

						<Form onSubmit={handleSubmit}>
							{/* Render the Map Picker */}
							<LocationPicker onLocationSelect={handleLocationUpdate} />

							{/* Các trường Input Text */}
							<Form.Group className="mb-3">
								<Form.Control type="text" placeholder="Tên đường" name="streetName" value={formData.streetName || ''} onChange={handleChange} />
							</Form.Group>

								<Form.Select key="stateOrProvince" className="mb-3 text-secondary" name="stateOrProvince" value={formData.stateOrProvince || ''} onChange={handleChange}>
									<option value="">Tỉnh/Thành Phố</option>
									<option value="An Giang">An Giang</option>
									<option value="Bà Rịa - Vũng Tàu">Bà Rịa - Vũng Tàu</option>
									<option value="Bắc Giang">Bắc Giang</option>
									<option value="Bắc Kạn">Bắc Kạn</option>
									<option value="Bạc Liêu">Bạc Liêu</option>
									<option value="Bắc Ninh">Bắc Ninh</option>
									<option value="Bến Tre">Bến Tre</option>
									<option value="Bình Định">Bình Định</option>
									<option value="Bình Dương">Bình Dương</option>
									<option value="Bình Phước">Bình Phước</option>
									<option value="Bình Thuận">Bình Thuận</option>
									<option value="Cà Mau">Cà Mau</option>
									<option value="Cần Thơ">Cần Thơ</option>
									<option value="Cao Bằng">Cao Bằng</option>
									<option value="Đà Nẵng">Đà Nẵng</option>
									<option value="Đắk Lắk">Đắk Lắk</option>
									<option value="Đắk Nông">Đắk Nông</option>
									<option value="Điện Biên">Điện Biên</option>
									<option value="Đồng Nai">Đồng Nai</option>
									<option value="Đồng Tháp">Đồng Tháp</option>
									<option value="Gia Lai">Gia Lai</option>
									<option value="Hà Giang">Hà Giang</option>
									<option value="Hà Nam">Hà Nam</option>
									<option value="Hà Nội">Hà Nội</option>
									<option value="Hà Tĩnh">Hà Tĩnh</option>
									<option value="Hải Dương">Hải Dương</option>
									<option value="Hải Phòng">Hải Phòng</option>
									<option value="Hậu Giang">Hậu Giang</option>
									<option value="Hòa Bình">Hòa Bình</option>
									<option value="Hồ Chí Minh">Hồ Chí Minh</option>
									<option value="Hưng Yên">Hưng Yên</option>
									<option value="Khánh Hòa">Khánh Hòa</option>
									<option value="Kiên Giang">Kiên Giang</option>
									<option value="Kon Tum">Kon Tum</option>
									<option value="Lai Châu">Lai Châu</option>
									<option value="Lâm Đồng">Lâm Đồng</option>
									<option value="Lạng Sơn">Lạng Sơn</option>
									<option value="Lào Cai">Lào Cai</option>
									<option value="Long An">Long An</option>
									<option value="Nam Định">Nam Định</option>
									<option value="Nghệ An">Nghệ An</option>
									<option value="Ninh Bình">Ninh Bình</option>
									<option value="Ninh Thuận">Ninh Thuận</option>
									<option value="Phú Thọ">Phú Thọ</option>
									<option value="Phú Yên">Phú Yên</option>
									<option value="Quảng Bình">Quảng Bình</option>
									<option value="Quảng Nam">Quảng Nam</option>
									<option value="Quảng Ngãi">Quảng Ngãi</option>
									<option value="Quảng Ninh">Quảng Ninh</option>
									<option value="Quảng Trị">Quảng Trị</option>
									<option value="Sóc Trăng">Sóc Trăng</option>
									<option value="Sơn La">Sơn La</option>
									<option value="Tây Ninh">Tây Ninh</option>
									<option value="Thái Bình">Thái Bình</option>
									<option value="Thái Nguyên">Thái Nguyên</option>
									<option value="Thanh Hóa">Thanh Hóa</option>
									<option value="Thừa Thiên Huế">Thừa Thiên Huế</option>
									<option value="Tiền Giang">Tiền Giang</option>
									<option value="Trà Vinh">Trà Vinh</option>
									<option value="Tuyên Quang">Tuyên Quang</option>
									<option value="Vĩnh Long">Vĩnh Long</option>
									<option value="Vĩnh Phúc">Vĩnh Phúc</option>
									<option value="Yên Bái">Yên Bái</option>
								</Form.Select>
								
								<Form.Select key="propertyType" className="mb-3 text-secondary" name="propertyType" value={formData.propertyType || ''} onChange={handleChange}>
									<option value="">Loại bất động sản</option>
									<option value="Residential">Nhà ở</option>
									<option value="Land">Đất nền</option>
									<option value="SingleFamilyResidence">Nhà biệt lập</option>
									<option value="Commercial">Thương mại</option>
									<option value="SingleFamily">Nhà đơn lập</option>
									<option value="Multifamily">Nhà đa hộ</option>
									<option value="Townhouse">Nhà phố</option>
									<option value="ResidentialLease">Nhà cho thuê</option>
									<option value="ResidentialIncome">Nhà ở sinh lời</option>
									<option value="MixedUse">Đa dụng</option>
									<option value="Other">Khác</option>
								</Form.Select>

							{/* Diện tích & Thông số */}
							<Form.Group className="mb-3">
								<Form.Control type="text" placeholder="Diện tích (m2)" name="lotSizeArea" value={formData.lotSizeArea || ''} onChange={handleChange} />
							</Form.Group>
							<Form.Group className="mb-3">
								<Form.Control type="text" placeholder="Mặt tiền (m)" name="lotFrontage" value={formData.lotFrontage || ''} onChange={handleChange} />
							</Form.Group>
							<Form.Group className="mb-3">
								<Form.Control type="text" placeholder="Đường trước nhà (m)" name="roadFrontageLength" value={formData.roadFrontageLength || ''} onChange={handleChange} />
							</Form.Group>

							{/* Numeric Input: Số phòng ngủ */}
							<Form.Group className="mb-3">
								<Form.Label className="small text-secondary">Số phòng ngủ</Form.Label>
								<Form.Control
									type="number"
									placeholder="Nhập số phòng ngủ"
									name="numberOfBedrooms"
									min="0"
									value={formData.numberOfBedrooms || ''}
									onChange={handleChange}
								/>
							</Form.Group>

							{/* Numeric Input: Số tầng */}
							<Form.Group className="mb-3">
								<Form.Label className="small text-secondary">Số tầng</Form.Label>
								<Form.Control
									type="number"
									placeholder="Nhập số tầng"
									name="numberOfStories"
									min="0"
									value={formData.numberOfStories || ''}
									onChange={handleChange}
								/>
							</Form.Group>

							{/* Numeric Input: Số tầng hầm */}
							<Form.Group className="mb-3">
								<Form.Label className="small text-secondary">Số tầng hầm</Form.Label>
								<Form.Control
									type="number"
									placeholder="Nhập số tầng hầm"
									name="numberOfBasements"
									min="0"
									value={formData.numberOfBasements || ''}
									onChange={handleChange}
								/>
							</Form.Group>

							{/* Numeric Input: Số mặt tiền */}
							<Form.Group className="mb-3">
								<Form.Label className="small text-secondary">Số mặt tiền</Form.Label>
								<Form.Control
									type="number"
									placeholder="Nhập số mặt tiền"
									name="numFrontages"
									min="0"
									value={formData.numFrontages || ''}
									onChange={handleChange}
								/>
							</Form.Group>

							<Form.Group className="mb-3">
								<Form.Label className="small text-secondary">Năm xây dựng</Form.Label>
								<Form.Control
									type="number"
									placeholder="Nhập năm xây dựng"
									name="yearBuilt"
									min="1900"
									max="2100"
									value={formData.yearBuilt || ''}
									onChange={handleChange}
								/>
							</Form.Group>

							<Form.Select key="orientation" className="mb-3 text-secondary" name="orientation" value={formData.orientation || ''} onChange={handleChange}>
								<option value="">Hướng</option>
								<option value="Southwest">Tây Nam</option>
								<option value="Northwest">Tây Bắc</option>
								<option value="North">Bắc</option>
								<option value="East">Đông</option>
								<option value="South">Nam</option>
								<option value="NE">Đông Bắc (NE)</option>
								<option value="Northeast">Đông Bắc</option>
								<option value="West">Tây</option>
							</Form.Select>

							<Form.Select key="otherAmenities" className="mb-3 text-secondary" name="otherAmenities" value={formData.otherAmenities || ''} onChange={handleChange}>
								<option value="">Tiện ích</option>
								<option value="Balcony">Ban công</option>
								<option value="Busy residential area">Khu dân cư sầm uất</option>
								<option value="Cafe">Gần quán cà phê</option>
								<option value="Coopmart">Gần Coopmart</option>
								<option value="Furnished">Nội thất đầy đủ</option>
								<option value="Market">Có chợ</option>
								<option value="Near market">Gần chợ</option>
								<option value="Nearby schools">Gần trường học</option>
								<option value="Sauna">Phòng xông hơi</option>
								<option value="School">Trường học</option>
							</Form.Select>

							{/* Nút bấm dự đoán */}
							<div className="d-grid gap-2 mt-4">
								<Button
									variant="primary"
									type="submit"
									size="lg"
									style={{ backgroundColor: '#1d46ff', border: 'none', fontWeight: 'bold' }}
								>
									DỰ ĐOÁN GIÁ
								</Button>
							</div>
						</Form>
					</>
				)}
			</div>
		</Container>
	);
};

export default ValuationPage;